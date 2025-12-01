/**
 * Database seed data for preset users
 */

import bcrypt from "bcryptjs";
import type { AppRepository } from "./AppRepository.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("app/database/seeds");

const SALT_ROUNDS = 10;

/**
 * Preset user accounts
 */
const PRESET_USERS = [
  { id: "usr-001", username: "111", password: "test01", displayName: "User 1" },
  { id: "usr-002", username: "222", password: "test02", displayName: "User 2" },
  { id: "usr-003", username: "333", password: "test03", displayName: "User 3" },
  { id: "usr-004", username: "555", password: "test04", displayName: "User 4" },
  { id: "usr-005", username: "666", password: "test05", displayName: "User 5" },
];

/**
 * Seed preset users into the database
 */
export async function seedUsers(repository: AppRepository): Promise<void> {
  const timestamp = Date.now();

  for (const user of PRESET_USERS) {
    // Skip if user already exists
    if (repository.userExists(user.username)) {
      logger.debug("User already exists, skipping", { username: user.username });
      continue;
    }

    logger.info("Creating preset user", { username: user.username });

    const hash = await bcrypt.hash(user.password, SALT_ROUNDS);

    repository.saveUser({
      id: user.id,
      username: user.username,
      passwordHash: hash,
      displayName: user.displayName,
      createdAt: timestamp,
    });
  }

  logger.info("User seeding complete", { count: PRESET_USERS.length });
}
