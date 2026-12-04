import { prisma } from "../../config/prisma.js";

export const findUserByEmail = (email: string) =>
  prisma.user.findUnique({
    where: { email },
  });

export const findUserByContractorId = (contractorId: string) =>
  prisma.user.findUnique({
    where: { contractorId },
  });

export const findUserByPendingEmail = (pendingEmail: string) =>
  prisma.user.findUnique({ where: { pendingEmail } });

export const findUserById = (id: string) =>
  prisma.user.findUnique({ where: { id } });

type DirectoryRole = "ADMIN" | "CONTRACTOR" | "GUARD";
type DirectoryFilters = {
  search?: string;
  role?: DirectoryRole;
};

const directoryWhere = ({ search, role }: DirectoryFilters) => ({
  ...(role ? { role } : {}),
  ...(search
    ? {
        OR: [
          { name: { contains: search } },
          { email: { contains: search } },
          { contractorId: { contains: search } },
        ],
      }
    : {}),
});

export const findUsersDirectory = async (input: {
  search?: string;
  role?: DirectoryRole;
  skip: number;
  take: number;
}) => {
  const where = directoryWhere(input);
  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        contractorId: true,
        isActive: true,
        isApproved: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { email: "asc" }],
      skip: input.skip,
      take: input.take,
    }),
    prisma.user.count({ where }),
  ]);
  return { data, total };
};

export const updateUserName = (id: string, name: string) =>
  prisma.user.update({
    where: { id },
    data: { name },
    select: { id: true, name: true, email: true },
  });

export const updateUserPassword = (id: string, passwordHash: string) =>
  prisma.user.update({ where: { id }, data: { passwordHash } });

export const savePendingEmailChange = (input: {
  id: string;
  email: string;
  codeHash: string;
  expiresAt: Date;
}) =>
  prisma.user.update({
    where: { id: input.id },
    data: {
      pendingEmail: input.email,
      emailChangeCodeHash: input.codeHash,
      emailChangeExpiresAt: input.expiresAt,
      emailChangeAttempts: 0,
      emailChangeLastSentAt: new Date(),
    },
  });

export const clearPendingEmailChange = (id: string) =>
  prisma.user.update({
    where: { id },
    data: {
      pendingEmail: null,
      emailChangeCodeHash: null,
      emailChangeExpiresAt: null,
      emailChangeAttempts: 0,
    },
  });

export const findEmailChangeByCodeHash = (codeHash: string) =>
  prisma.user.findFirst({
    where: { emailChangeCodeHash: codeHash },
    select: {
      id: true,
      pendingEmail: true,
      emailChangeExpiresAt: true,
    },
  });

export const findPendingEmailChangeForUser = (id: string) =>
  prisma.user.findUnique({
    where: { id },
    select: {
      pendingEmail: true,
      emailChangeCodeHash: true,
      emailChangeExpiresAt: true,
      emailChangeAttempts: true,
    },
  });

export const incrementEmailChangeAttempts = (id: string) =>
  prisma.user.updateMany({
    where: { id, emailChangeAttempts: { lt: 5 } },
    data: { emailChangeAttempts: { increment: 1 } },
  });

export const confirmPendingEmailChange = (input: {
  id: string;
  email: string;
  codeHash: string;
}) =>
  prisma.user.updateMany({
    where: {
      id: input.id,
      pendingEmail: input.email,
      emailChangeCodeHash: input.codeHash,
      emailChangeExpiresAt: { gt: new Date() },
      emailChangeAttempts: { lt: 5 },
    },
    data: {
      email: input.email,
      pendingEmail: null,
      emailChangeCodeHash: null,
      emailChangeExpiresAt: null,
      emailChangeAttempts: 0,
    },
  });

export const createContractorUser = (data: {
  email: string;
  name: string;
  passwordHash: string;
  contractorId: string;
}) =>
  prisma.user.create({
    data: {
      ...data,
      role: "CONTRACTOR",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      contractorId: true,
      isActive: true,
      createdAt: true,
    },
  });

export const createGuardUser = (data: {
  email: string;
  passwordHash: string;
}) =>
  prisma.user.create({
    data: { ...data, role: "GUARD", contractorId: null },
    select: {
      id: true,
      email: true,
      role: true,
      contractorId: true,
      isActive: true,
      createdAt: true,
    },
  });

export const createContractorRegistration = (data: {
  email: string;
  name: string;
  passwordHash: string;
  contractorId: string;
}) =>
  prisma.user.create({
    data: { ...data, role: "CONTRACTOR", isApproved: false },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      contractorId: true,
      isApproved: true,
      createdAt: true,
    },
  });

export const findPendingContractorRegistrations = () =>
  prisma.user.findMany({
    where: { role: "CONTRACTOR", isApproved: false },
    select: {
      id: true,
      name: true,
      email: true,
      contractorId: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

export const approveContractorRegistrationById = async (id: string) => {
  const result = await prisma.user.updateMany({
    where: { id, role: "CONTRACTOR", isApproved: false },
    data: { isApproved: true },
  });
  return result.count;
};

export const rejectContractorRegistrationById = async (id: string) => {
  const result = await prisma.user.deleteMany({
    where: { id, role: "CONTRACTOR", isApproved: false },
  });
  return result.count;
};
