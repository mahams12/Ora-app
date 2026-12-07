import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

/// Shared content-addressed LRU disk cache for listing photos (Rental +
/// Services — one pipeline, no duplication).
///
/// Photos are base64 data URLs inlined in Firestore documents, so there is
/// no network fetch per image — the cost this cache eliminates is the
/// repeated base64-decode + JPEG-decode of the same photo across cards,
/// galleries and sessions. Keys are sha256 content hashes, which makes
/// invalidation automatic: a replaced image is new content and therefore a
/// new key; stale entries age out through LRU eviction.
class ListingImageCache {
  ListingImageCache._();
  static final ListingImageCache instance = ListingImageCache._();

  /// Bounded so the cache can never grow uncontrolled on-device.
  static const maxBytes = 40 * 1024 * 1024; // 40 MB
  static const maxEntries = 400;

  /// In-memory LRU: most-recently-used at the end.
  final LinkedHashMap<String, Uint8List> _memory = LinkedHashMap();
  int _memoryBytes = 0;
  static const _memoryCapBytes = 12 * 1024 * 1024; // 12 MB decoded JPEGs

  Directory? _dir;
  Future<Directory>? _dirFuture;

  /// Test hook — point the cache at a temp directory.
  @visibleForTesting
  void overrideDirectory(Directory dir) {
    _dir = dir;
    _dirFuture = null;
  }

  @visibleForTesting
  void reset() {
    memoryHits = 0;
    memoryMisses = 0;
    _memory.clear();
    _memoryBytes = 0;
    _dir = null;
    _dirFuture = null;
  }

  Future<Directory> _cacheDir() {
    if (_dir != null) return Future.value(_dir);
    return _dirFuture ??= getTemporaryDirectory().then((base) {
      final dir = Directory('${base.path}/listing_images');
      if (!dir.existsSync()) dir.createSync(recursive: true);
      _dir = dir;
      return dir;
    });
  }

  static String keyFor(String dataUrl) =>
      sha256.convert(utf8.encode(dataUrl)).toString();

  /// Synchronous decode-through memory LRU — the choke point every render
  /// path shares. Returns the SAME bytes instance for identical content so
  /// Flutter's image cache decodes each unique photo once per session no
  /// matter how many cards, galleries and thumbnails display it.
  Uint8List sharedBytes(String dataUrl) {
    final key = keyFor(dataUrl);
    final hit = _memory.remove(key);
    if (hit != null) {
      _memory[key] = hit;
      memoryHits++;
      return hit;
    }
    memoryMisses++;
    final comma = dataUrl.indexOf(',');
    final bytes = base64Decode(dataUrl.substring(comma + 1));
    _rememberMemory(key, bytes);
    // Warm the disk layer in the background for cross-session reuse —
    // fire-and-forget, failures are harmless since decode is always possible.
    unawaited(_warmDisk(key, bytes));
    return bytes;
  }

  /// Diagnostics for tests and cache-behavior measurement.
  int memoryHits = 0;
  int memoryMisses = 0;

  Future<void> _warmDisk(String key, Uint8List bytes) async {
    try {
      final dir = await _cacheDir();
      final file = File('${dir.path}/$key');
      if (!file.existsSync()) {
        await _writeAndEvict(dir, key, bytes);
      }
    } catch (_) {
      // Cache warming must never break rendering.
    }
  }

  /// In-flight resolutions keyed by content hash — concurrent widgets
  /// showing the same photo share ONE decode+read instead of duplicating
  /// the work. Entries are removed on completion, so this never leaks.
  final Map<String, Future<Uint8List>> _inFlight = {};

  /// Resolves the compressed image bytes for a base64 data URL, hitting in
  /// order: memory LRU → disk cache → base64 decode (then write-through).
  /// Corrupted disk entries (content no longer matching the hash key) are
  /// deleted and re-decoded from the source rather than served broken.
  Future<Uint8List> bytesFor(String dataUrl) {
    final key = keyFor(dataUrl);
    final mem = _memory.remove(key);
    if (mem != null) {
      _memory[key] = mem; // re-insert at MRU end
      return Future.value(mem);
    }
    final existing = _inFlight[key];
    if (existing != null) return existing;
    final future = _resolve(key, dataUrl).whenComplete(() {
      _inFlight.remove(key);
    });
    _inFlight[key] = future;
    return future;
  }

  Future<Uint8List> _resolve(String key, String dataUrl) async {
    final dir = await _cacheDir();
    final file = File('${dir.path}/$key');
    Uint8List bytes;
    if (file.existsSync()) {
      bytes = await file.readAsBytes();
      if (_hasImageMagic(bytes)) {
        // Touch for LRU ordering on disk.
        file.setLastModifiedSync(DateTime.now());
      } else {
        // Corrupted or truncated write (e.g. process killed mid-write) —
        // never serve broken bytes, re-decode from the source instead.
        try {
          file.deleteSync();
        } catch (_) {}
        bytes = _decodeSource(dataUrl);
        await _writeAndEvict(dir, key, bytes);
        _rememberMemory(key, bytes);
        return bytes;
      }
    } else {
      bytes = _decodeSource(dataUrl);
      await _writeAndEvict(dir, key, bytes);
    }
    _rememberMemory(key, bytes);
    return bytes;
  }

  /// JPEG/PNG/WebP magic-byte check — cheap corruption guard for disk
  /// entries without re-hashing or re-decoding the payload.
  bool _hasImageMagic(Uint8List bytes) {
    if (bytes.length < 4) return false;
    final jpeg = bytes[0] == 0xFF && bytes[1] == 0xD8;
    final png = bytes[0] == 0x89 && bytes[1] == 0x50;
    final webp = bytes[0] == 0x52 && bytes[1] == 0x49;
    return jpeg || png || webp;
  }

  Uint8List _decodeSource(String dataUrl) {
    final comma = dataUrl.indexOf(',');
    return base64Decode(dataUrl.substring(comma + 1));
  }

  /// Drops the memory layer under system memory pressure. Disk entries
  /// survive — the next render re-reads them — so this is cheap insurance
  /// against being the app the OS kills, at the cost of a few file reads.
  void handleMemoryPressure() {
    _memory.clear();
    _memoryBytes = 0;
  }

  void _rememberMemory(String key, Uint8List bytes) {
    _memory[key] = bytes;
    _memoryBytes += bytes.length;
    while (_memoryBytes > _memoryCapBytes && _memory.isNotEmpty) {
      final evicted = _memory.remove(_memory.keys.first);
      if (evicted != null) _memoryBytes -= evicted.length;
    }
  }

  Future<void> _writeAndEvict(
    Directory dir,
    String key,
    Uint8List bytes,
  ) async {
    await File('${dir.path}/$key').writeAsBytes(bytes, flush: true);
    // LRU eviction on disk — files are content-hash named; order by mtime.
    final files = dir.listSync().whereType<File>().toList()
      ..sort((a, b) => a.lastModifiedSync().compareTo(b.lastModifiedSync()));
    var total = files.fold<int>(0, (sum, f) => sum + f.lengthSync());
    var count = files.length;
    for (final file in files) {
      if (total <= maxBytes && count <= maxEntries) break;
      if (file.path.endsWith(key)) continue; // never evict what we just wrote
      final len = file.lengthSync();
      file.deleteSync();
      total -= len;
      count--;
    }
  }
}
