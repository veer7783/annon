import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";

const prisma = new PrismaClient();

function hash(ip: string) {
  return crypto.createHash("sha256").update(ip).digest("hex");
}

async function main() {
  console.log("Seeding AnonConnect...");

  // Demo banned IP (hash of 0.0.0.0 — harmless placeholder)
  await prisma.bannedIp.upsert({
    where: { ipHash: hash("0.0.0.0") },
    create: { ipHash: hash("0.0.0.0"), reason: "Seed placeholder" },
    update: {},
  });

  const users = await Promise.all(
    ["US", "IN", "GB", "DE", "BR"].map((country, i) =>
      prisma.user.create({
        data: {
          sessionId: uuidv4(),
          country,
          language: i % 2 === 0 ? "en" : "hi",
          interests: ["coding", "gaming", "music"][i % 3],
        },
      })
    )
  );

  const chat = await prisma.chat.create({
    data: {
      user1Id: users[0].id,
      user2Id: users[1].id,
      interests: "gaming",
      endedAt: new Date(),
    },
  });

  await prisma.message.createMany({
    data: [
      {
        chatId: chat.id,
        senderId: users[0].id,
        content: "Hey! What games do you play?",
      },
      {
        chatId: chat.id,
        senderId: users[1].id,
        content: "Mostly indie stuff. You?",
      },
    ],
  });

  await prisma.report.create({
    data: {
      reporterId: users[2].id,
      reportedId: users[3].id,
      reason: "spam",
      details: "Seeded sample report",
      status: "pending",
    },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.dailyStat.upsert({
    where: { date: today },
    create: {
      date: today,
      totalUsers: users.length,
      totalChats: 1,
      totalMessages: 2,
      peakOnline: 5,
      avgDurationSec: 120,
    },
    update: {},
  });

  console.log(`Seeded ${users.length} users, 1 chat, 1 report.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
