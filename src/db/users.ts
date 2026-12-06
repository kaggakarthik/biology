import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const safeEmail = email || 'researcher@ecogrow.lab';
    const fallbackName = displayName || safeEmail.split('@')[0] || 'Research Engineer';

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      if (existing[0].email !== safeEmail) {
        const updated = await db
          .update(users)
          .set({ email: safeEmail })
          .where(eq(users.uid, uid))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        displayName: fallbackName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: safeEmail },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Failed to synchronize researcher profile.', { cause: error });
  }
}
