import bcrypt from "bcryptjs";
import {
  approveContractorRegistrationById,
  createContractorRegistration,
  createContractorUser,
  createGuardUser,
  findPendingContractorRegistrations,
  findUserByContractorId,
  findUserByEmail,
  rejectContractorRegistrationById,
} from "../auth/auth.repository.js";

export class UsersServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "UsersServiceError";
  }
}

function validateCredentials(input: unknown) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "El cuerpo debe ser un objeto JSON.");
  }

  const { email, password } = input as Record<string, unknown>;
  if (typeof email !== "string" || !email.trim() || email.length > 191 || !email.includes("@")) {
    throw new UsersServiceError(400, "Debes enviar un correo válido.");
  }
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    bcrypt.truncates(password)
  ) {
    throw new UsersServiceError(400, "La contraseña debe tener entre 12 y 72 bytes.");
  }
  return { email: email.trim().toLowerCase(), password };
}

function validateContractorId(input: unknown) {
  if (typeof input !== "string" || !input.trim() || input.trim().length > 64) {
    throw new UsersServiceError(400, "Debes enviar un código de contratista válido.");
  }
  return input.trim();
}

function validateName(input: unknown) {
  if (typeof input !== "string" || !input.trim() || input.trim().length > 191) {
    throw new UsersServiceError(400, "Debes enviar el nombre completo del contratista.");
  }
  return input.trim().replace(/\s+/g, " ");
}

export const createContractorAccount = async (input: unknown) => {
  const { email, password } = validateCredentials(input);
  const data = input as Record<string, unknown>;
  const contractorId = validateContractorId(data.contractorId);
  const name = validateName(data.name);

  const normalizedEmail = email;
  const normalizedContractorId = contractorId;

  if (await findUserByEmail(normalizedEmail)) {
    throw new UsersServiceError(409, "Ya existe una cuenta con ese correo.");
  }

  if (await findUserByContractorId(normalizedContractorId)) {
    throw new UsersServiceError(409, "Ese contratista ya tiene una cuenta.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await createContractorUser({
      email: normalizedEmail,
      name,
      passwordHash,
      contractorId: normalizedContractorId,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new UsersServiceError(409, "Ya existe una cuenta con esos datos.");
    }
    throw error;
  }
};

export const submitContractorRegistration = async (input: unknown) => {
  const { email, password } = validateCredentials(input);
  const data = input as Record<string, unknown>;
  const contractorId = validateContractorId(data.contractorId);
  const name = validateName(data.name);

  if (await findUserByEmail(email)) {
    throw new UsersServiceError(409, "Ya existe una cuenta o solicitud con ese correo.");
  }
  if (await findUserByContractorId(contractorId)) {
    throw new UsersServiceError(409, "Ese código ya tiene una cuenta o solicitud registrada.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await createContractorRegistration({ email, name, passwordHash, contractorId });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new UsersServiceError(409, "Ya existe una solicitud con esos datos.");
    }
    throw error;
  }
};

export const getPendingContractorRegistrations = () => findPendingContractorRegistrations();

export const approveContractorRegistration = async (id: string) => {
  const updated = await approveContractorRegistrationById(id);
  if (!updated) throw new UsersServiceError(404, "La solicitud no existe o ya fue revisada.");
};

export const rejectContractorRegistration = async (id: string) => {
  const deleted = await rejectContractorRegistrationById(id);
  if (!deleted) throw new UsersServiceError(404, "La solicitud no existe o ya fue revisada.");
};

export const createGuardAccount = async (input: unknown) => {
  const { email, password } = validateCredentials(input);
  if (await findUserByEmail(email)) {
    throw new UsersServiceError(409, "Ya existe una cuenta con ese correo.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await createGuardUser({ email, passwordHash });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new UsersServiceError(409, "Ya existe una cuenta con ese correo.");
    }
    throw error;
  }
};
