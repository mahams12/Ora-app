/**
 * Chat RTDB projection tests — verifies the fan-out that makes inquiry
 * messages live for the Flutter RTDB listeners (chatMessages + chatInbox +
 * chatAccess grants) and the best-effort failure contract.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from 'firebase-admin/database';
import {
  __setChatRtdbForTest,
  projectChatAccessToRtdb,
  projectInquiryMessageToRtdb,
} from '../marketplace/chat_rtdb';

const updates: Record<string, unknown>[] = [];
const accessUpdates: Record<string, unknown>[] = [];
let updateShouldThrow = false;

const fakeDb = {
  ref: (path?: string) => ({
    update: async (u: Record<string, unknown>) => {
      if (updateShouldThrow) throw new Error('rtdb down');
      if (path === undefined || path === '') updates.push(u);
      else accessUpdates.push(u);
    },
  }),
} as unknown as Database;

const THREAD = {
  threadId: 'thread-1',
  guestUid: 'guest-uid',
  ownerUid: 'owner-uid',
  listingTitle: 'Cozy flat',
};

const MSG = {
  messageId: 'msg-1',
  senderUid: 'guest-uid',
  body: 'Is it still available?',
  sentAt: '2025-01-01T00:00:00.000Z',
};

beforeEach(() => {
  updates.length = 0;
  accessUpdates.length = 0;
  updateShouldThrow = false;
});

afterEach(() => {
  __setChatRtdbForTest(undefined);
  vi.restoreAllMocks();
});

describe('chat RTDB projection', () => {
  it('writes message, recipient inbox nudge and both access grants in one update', async () => {
    __setChatRtdbForTest(fakeDb);
    await projectInquiryMessageToRtdb(THREAD, MSG, 'rental');

    expect(updates).toHaveLength(1);
    const u = updates[0]!;
    expect(u['chatMessages/thread-1/msg-1']).toEqual({
      senderUid: 'guest-uid',
      body: 'Is it still available?',
      sentAt: MSG.sentAt,
    });
    // guest sent → owner is the inbox recipient
    expect(u['chatInbox/owner-uid/thread-1']).toMatchObject({
      title: 'Cozy flat',
      kind: 'rental',
      lastMessageBy: 'guest-uid',
      otherUid: 'guest-uid',
    });
    expect(u['chatAccess/thread-1/guest-uid']).toBe(true);
    expect(u['chatAccess/thread-1/owner-uid']).toBe(true);
  });

  it('routes the inbox nudge to the guest when the owner sends', async () => {
    __setChatRtdbForTest(fakeDb);
    await projectInquiryMessageToRtdb(
      THREAD,
      { ...MSG, senderUid: 'owner-uid' },
      'service',
    );
    expect(updates[0]!['chatInbox/guest-uid/thread-1']).toMatchObject({
      kind: 'service',
      lastMessageBy: 'owner-uid',
    });
    expect(updates[0]!['chatInbox/owner-uid/thread-1']).toBeUndefined();
  });

  it('truncates inbox preview to 120 chars but keeps full body', async () => {
    __setChatRtdbForTest(fakeDb);
    const long = 'x'.repeat(200);
    await projectInquiryMessageToRtdb(THREAD, { ...MSG, body: long }, 'rental');
    const inbox = updates[0]!['chatInbox/owner-uid/thread-1'] as {
      preview: string;
    };
    expect(inbox.preview).toHaveLength(120);
    expect(
      (updates[0]!['chatMessages/thread-1/msg-1'] as { body: string }).body,
    ).toHaveLength(200);
  });

  it('grants chatAccess to both participants on thread open', async () => {
    __setChatRtdbForTest(fakeDb);
    await projectChatAccessToRtdb(THREAD);
    expect(accessUpdates).toEqual([{ 'guest-uid': true, 'owner-uid': true }]);
  });

  it('is a no-op when RTDB is not configured', async () => {
    __setChatRtdbForTest(undefined);
    const saved = process.env.FIREBASE_DATABASE_URL;
    delete process.env.FIREBASE_DATABASE_URL;
    try {
      await projectInquiryMessageToRtdb(THREAD, MSG, 'rental');
      await projectChatAccessToRtdb(THREAD);
    } finally {
      if (saved !== undefined) process.env.FIREBASE_DATABASE_URL = saved;
    }
    expect(updates).toHaveLength(0);
    expect(accessUpdates).toHaveLength(0);
  });

  it('swallows RTDB failures (best-effort fan-out)', async () => {
    __setChatRtdbForTest(fakeDb);
    updateShouldThrow = true;
    await expect(
      projectInquiryMessageToRtdb(THREAD, MSG, 'rental'),
    ).resolves.toBeUndefined();
    await expect(projectChatAccessToRtdb(THREAD)).resolves.toBeUndefined();
  });
});
