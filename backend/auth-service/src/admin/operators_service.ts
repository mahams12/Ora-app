import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import {
  ADMIN_OPERATORS_COLLECTION,
  ADMIN_ROLES,
  ROLE_DEFAULT_PERMISSIONS,
  type AdminOperator,
  type AdminRole,
  type AdminOperatorStatus,
} from './types';

export class OperatorError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export interface OperatorView {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: AdminRole;
  permissions: string[];
  status: AdminOperatorStatus;
  notes: string | null;
  lastSignInAt: string | null;
  createdAt: unknown;
  updatedAt: unknown;
}

function roleOrInvalid(raw: unknown): AdminRole {
  if (
    typeof raw === 'string' &&
    (ADMIN_ROLES as readonly string[]).includes(raw)
  ) {
    return raw as AdminRole;
  }
  throw new OperatorError('VALIDATION_ERROR', 400, 'Invalid admin role.');
}

function permissionsOrInvalid(raw: unknown): string[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.some((p) => typeof p !== 'string')) {
    throw new OperatorError(
      'VALIDATION_ERROR',
      400,
      'permissions must be an array of strings.',
    );
  }
  return raw as string[];
}

function assertGrantsHeld(caller: AdminOperator, grants: string[]): void {
  const missing = grants.filter((g) => !caller.permissions.includes(g));
  if (missing.length > 0) {
    throw new OperatorError(
      'PERMISSION_DENIED',
      403,
      `Cannot grant permissions you do not hold: ${missing.join(', ')}.`,
    );
  }
}

/** Firebase password-reset email (invite) via public client REST — best-effort. */
async function sendPasswordSetupEmail(email: string): Promise<boolean> {
  const apiKey =
    process.env.ORA_ADMIN_WEB_API_KEY ??
    'AIzaSyD7c36Ib75-RfI_apkBbvDNvAn1HVLjsrQ';
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export class AdminOperatorsService {
  constructor(
    private readonly db: Firestore,
    private readonly auth: Auth,
  ) {}

  private col() {
    return this.db.collection(ADMIN_OPERATORS_COLLECTION);
  }

  async list(): Promise<OperatorView[]> {
    const snap = await this.col().orderBy('createdAt', 'asc').get();
    const views = await Promise.all(
      snap.docs.map(async (doc) => {
        const d = doc.data();
        let lastSignInAt: string | null = null;
        try {
          const u = await this.auth.getUser(doc.id);
          lastSignInAt = u.metadata?.lastSignInTime ?? null;
          if (u.disabled) d.status = 'disabled';
        } catch {
          /* auth user may not exist yet */
        }
        return {
          uid: doc.id,
          email: typeof d.email === 'string' ? d.email : null,
          displayName: typeof d.displayName === 'string' ? d.displayName : null,
          role: d.role,
          permissions: Array.isArray(d.permissions) ? d.permissions : [],
          status:
            d.status === 'active' ||
            d.status === 'suspended' ||
            d.status === 'disabled'
              ? d.status
              : 'disabled',
          notes: typeof d.notes === 'string' ? d.notes : null,
          lastSignInAt,
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        } satisfies OperatorView;
      }),
    );
    return views;
  }

  /**
   * Create an operator grant. Accepts {email, displayName?, role,
   * permissions?, notes?} — resolves/creates the Firebase Auth user, writes
   * adminOperators/{uid}, sends a set-your-own-password email for new
   * accounts. Idempotent by doc existence: existing operator → 409.
   */
  async create(
    caller: AdminOperator,
    body: Record<string, unknown>,
  ): Promise<{ operator: OperatorView; emailSent: boolean; authUserCreated: boolean }> {
    const role = roleOrInvalid(body.role);
    const permissions =
      permissionsOrInvalid(body.permissions) ??
      [...ROLE_DEFAULT_PERMISSIONS[role]];
    assertGrantsHeld(caller, permissions);

    const email =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().toLowerCase()
        : null;
    const explicitUid = typeof body.uid === 'string' ? body.uid.trim() : null;
    if (!email && !explicitUid) {
      throw new OperatorError(
        'VALIDATION_ERROR',
        400,
        'email or uid is required.',
      );
    }
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 80)
        : null;
    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().slice(0, 500)
        : null;

    let uid: string;
    let authUserCreated = false;
    if (explicitUid) {
      try {
        await this.auth.getUser(explicitUid);
      } catch {
        throw new OperatorError(
          'AUTH_USER_NOT_FOUND',
          404,
          'No Firebase Auth user with that uid.',
        );
      }
      uid = explicitUid;
    } else {
      try {
        uid = (await this.auth.getUserByEmail(email!)).uid;
      } catch (err) {
        if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
        const created = await this.auth.createUser({
          email: email!,
          displayName: displayName ?? undefined,
          emailVerified: false,
        });
        uid = created.uid;
        authUserCreated = true;
      }
    }

    const ref = this.col().doc(uid);
    if ((await ref.get()).exists) {
      throw new OperatorError(
        'ALREADY_OPERATOR',
        409,
        'That user is already an admin operator.',
      );
    }

    const nowIso = new Date().toISOString();
    await ref.set({
      uid,
      role,
      permissions,
      status: 'active',
      displayName,
      email,
      notes,
      createdBy: caller.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const emailSent = authUserCreated && email
      ? await sendPasswordSetupEmail(email)
      : false;

    return {
      operator: {
        uid,
        email,
        displayName,
        role,
        permissions,
        status: 'active',
        notes,
        lastSignInAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      emailSent,
      authUserCreated,
    };
  }

  /** Update role/permissions/status/displayName/notes. Cannot modify self. Idempotent. */
  async update(
    caller: AdminOperator,
    uid: string,
    body: Record<string, unknown>,
  ): Promise<{ changed: Record<string, { from: unknown; to: unknown }> | null; previous: Record<string, unknown>; next: Record<string, unknown> }> {
    if (uid === caller.uid) {
      throw new OperatorError(
        'CANNOT_MODIFY_SELF',
        409,
        'Operators cannot modify their own record.',
      );
    }
    const ref = this.col().doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Operator not found.');
    }
    const cur = snap.data()!;

    const patch: Record<string, unknown> = {};
    const diff: Record<string, { from: unknown; to: unknown }> = {};

    if (body.role !== undefined) {
      const role = roleOrInvalid(body.role);
      if (role !== cur.role) {
        patch.role = role;
        diff.role = { from: cur.role, to: role };
        // role change without explicit permissions → apply new role defaults
        if (body.permissions === undefined) {
          patch.permissions = [...ROLE_DEFAULT_PERMISSIONS[role]];
          diff.permissions = { from: cur.permissions, to: patch.permissions };
        }
      }
    }
    if (body.permissions !== undefined) {
      const permissions = permissionsOrInvalid(body.permissions)!;
      assertGrantsHeld(caller, permissions);
      const changed =
        JSON.stringify([...permissions].sort()) !==
        JSON.stringify([...(cur.permissions ?? [])].sort());
      if (changed) {
        patch.permissions = permissions;
        diff.permissions = { from: cur.permissions, to: permissions };
      }
    }
    if (body.status !== undefined) {
      const status = body.status;
      if (status !== 'active' && status !== 'suspended' && status !== 'disabled') {
        throw new OperatorError('VALIDATION_ERROR', 400, 'Invalid status.');
      }
      if (status !== cur.status) {
        patch.status = status;
        diff.status = { from: cur.status, to: status };
      }
    }
    for (const field of ['displayName', 'notes'] as const) {
      if (body[field] !== undefined) {
        const v =
          typeof body[field] === 'string' && body[field].trim()
            ? (body[field] as string).trim()
            : null;
        if (v !== (cur[field] ?? null)) {
          patch[field] = v;
          diff[field] = { from: cur[field] ?? null, to: v };
        }
      }
    }

    if (Object.keys(diff).length === 0) {
      return { changed: null, previous: {}, next: {} };
    }
    patch.updatedAt = new Date().toISOString();
    await ref.update(patch);
    return {
      changed: diff,
      previous: Object.fromEntries(
        Object.entries(diff).map(([k, v]) => [k, v.from]),
      ),
      next: Object.fromEntries(
        Object.entries(diff).map(([k, v]) => [k, v.to]),
      ),
    };
  }

  /** status→disabled. Cannot disable self or the last active super_admin. */
  async disable(caller: AdminOperator, uid: string): Promise<void> {
    if (uid === caller.uid) {
      throw new OperatorError(
        'CANNOT_MODIFY_SELF',
        409,
        'Operators cannot disable their own record.',
      );
    }
    const ref = this.col().doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new OperatorError('NOT_FOUND', 404, 'Operator not found.');
    }
    const cur = snap.data()!;
    if (cur.status === 'disabled') return; // idempotent

    if (cur.role === 'super_admin' && cur.status === 'active') {
      const supers = await this.col()
        .where('role', '==', 'super_admin')
        .where('status', '==', 'active')
        .count()
        .get();
      if (supers.data().count <= 1) {
        throw new OperatorError(
          'LAST_SUPER_ADMIN',
          409,
          'Cannot disable the last active super admin.',
        );
      }
    }
    await ref.update({
      status: 'disabled',
      updatedAt: new Date().toISOString(),
      disabledAt: new Date().toISOString(),
      disabledBy: caller.uid,
    });
  }
}
