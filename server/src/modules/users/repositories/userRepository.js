import { eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { users } from '../../../database/schema/index.js';

export const userRepository = {
  async findByEmail(email, executor = db) {
    const [user] = await executor.select().from(users).where(eq(users.email, email)).limit(1);
    return user || null;
  },

  async findById(id, executor = db) {
    const [user] = await executor.select().from(users).where(eq(users.id, id)).limit(1);
    return user || null;
  },

  async create({ name, email, passwordHash, phone = null }, executor = db) {
    const [created] = await executor
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        phone,
        status: 'ACTIVE',
      })
      .returning();
    return created;
  },

  async updatePassword(userId, passwordHash, executor = db) {
    const [updated] = await executor
      .update(users)
      .set({
        passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated || null;
  },
};
