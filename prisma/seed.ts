import "dotenv/config";
import { PrismaClient, MediaType, ItemStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { blindIndex, encryptField, encryptNullable } from "../src/lib/crypto";

const prisma = new PrismaClient();

// Log in with these after seeding: you@example.com / password123
const DEFAULT_USER = {
  email: "you@example.com",
  name: "You",
  password: "password123",
};

async function main() {
  const passwordHash = await bcrypt.hash(DEFAULT_USER.password, 12);
  const emailHash = blindIndex(DEFAULT_USER.email);

  const user = await prisma.user.upsert({
    where: { emailHash },
    update: {},
    create: {
      email: encryptField(DEFAULT_USER.email),
      emailHash,
      name: encryptNullable(DEFAULT_USER.name),
      passwordHash,
      // Seeded for local dev convenience — skip the real verification
      // email round-trip for the account you log in with immediately.
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
  });

  const items: Array<Omit<Parameters<typeof prisma.mediaItem.create>[0]["data"], "userId">> = [
    {
      type: MediaType.BOOK,
      title: "The Remains of the Day",
      creator: "Kazuo Ishiguro",
      year: 1989,
      genre: "Literary Fiction",
      status: ItemStatus.COMPLETED,
      rating: 5,
      notes: encryptNullable("The restraint is the whole point. Reread the ending twice."),
      progress: 245,
      totalUnits: 245,
      finishedAt: new Date("2026-03-02"),
    },
    {
      type: MediaType.MOVIE,
      title: "Interstellar",
      creator: "Christopher Nolan",
      year: 2014,
      genre: "Sci-Fi",
      status: ItemStatus.COMPLETED,
      rating: 4.5,
      notes: encryptNullable("Docking sequence score still gets me."),
      finishedAt: new Date("2026-01-14"),
    },
    {
      type: MediaType.ALBUM,
      title: "Fetch the Bolt Cutters",
      creator: "Fiona Apple",
      year: 2020,
      genre: "Art Pop",
      status: ItemStatus.COMPLETED,
      rating: 5,
      progress: 13,
      totalUnits: 13,
      finishedAt: new Date("2026-02-20"),
    },
    {
      type: MediaType.SHOW,
      title: "Succession",
      creator: "Jesse Armstrong",
      year: 2018,
      genre: "Drama",
      status: ItemStatus.IN_PROGRESS,
      progress: 18,
      totalUnits: 39,
      startedAt: new Date("2026-05-01"),
    },
    {
      type: MediaType.ANIME,
      title: "My Hero Academia",
      creator: "Bones",
      year: 2016,
      genre: "Shonen",
      status: ItemStatus.DNF,
      rating: 3,
      progress: 45,
      totalUnits: 138,
      notes: encryptNullable("Fell off after the license exam arc, might come back."),
    },
    {
      type: MediaType.MANGA,
      title: "Vinland Saga",
      creator: "Makoto Yukimura",
      year: 2005,
      genre: "Historical",
      status: ItemStatus.IN_PROGRESS,
      progress: 90,
      totalUnits: 210,
      startedAt: new Date("2026-04-10"),
    },
    {
      type: MediaType.BOOK,
      title: "Project Hail Mary",
      creator: "Andy Weir",
      year: 2021,
      genre: "Sci-Fi",
      status: ItemStatus.PLANNED,
    },
  ];

  for (const item of items) {
    await prisma.mediaItem.create({ data: { ...item, userId: user.id } });
  }

  console.log(`Seeded ${items.length} items for ${DEFAULT_USER.email}`);
  console.log(`Log in with: ${DEFAULT_USER.email} / ${DEFAULT_USER.password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
