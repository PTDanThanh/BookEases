import "server-only";
import mongoose from "mongoose";
const state = globalThis.__bookeaseDatabase ??= { connection: null, indexes: null };
export async function getDb() {
  if (!process.env.MONGODB_URI) throw new Error("Thiếu MONGODB_URI");
  if (!state.connection) {
    state.connection = mongoose.connect(process.env.MONGODB_URI).catch(error => {
      state.connection = null;
      throw error;
    });
  }
  await state.connection;
  const db = mongoose.connection.db;
  if (!state.indexes) {
    state.indexes = Promise.all([
      db.collection("bookease_users").createIndex({ email: 1 }, { unique: true }),
      db.collection("bookease_sessions").createIndex({ tokenHash: 1 }, { unique: true }),
      db.collection("bookease_sessions").createIndex({ familyId: 1, revokedAt: 1, expiresAt: 1 }),
      db.collection("bookease_sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("bookease_favorites").createIndex({ userId: 1, bookId: 1 }, { unique: true }),
      db.collection("bookease_auth_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch(error => { state.indexes = null; throw error; });
  }
  await state.indexes;
  return db;
}
