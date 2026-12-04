import { prisma } from "../../config/prisma.js";

export const findUserByEmail = (email: string) =>
  prisma.user.findUnique({
    where: { email },
  });

export const findUserByContractorId = (contractorId: string) =>
  prisma.user.findUnique({
    where: { contractorId },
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
