import bcrypt from "bcryptjs";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import {
  approveContractorRegistrationById,
  createContractorRegistration,
  createContractorUser,
  createGuardUser,
  clearPendingEmailChange,
  confirmPendingEmailChange,
  findPendingEmailChangeForUser,
  findUserById,
  findPendingContractorRegistrations,
  findUserByContractorId,
  findUserByEmail,
  findUserByPendingEmail,
  findUsersDirectory,
  incrementEmailChangeAttempts,
  rejectContractorRegistrationById,
  savePendingEmailChange,
  updateUserName,
  updateUserPassword,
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

export const getUsersDirectory = (input: unknown) => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "Los filtros de usuarios no son válidos.");
  }
  const query = input as Record<string, unknown>;
  const search = query.search;
  if (
    search !== undefined &&
    (typeof search !== "string" || search.length > 191)
  ) {
    throw new UsersServiceError(400, "La búsqueda no puede superar 191 caracteres.");
  }
  const role = query.role;
  if (
    role !== undefined &&
    role !== "ADMIN" &&
    role !== "CONTRACTOR" &&
    role !== "GUARD"
  ) {
    throw new UsersServiceError(400, "El filtro de rol no es válido.");
  }
  const parsePageValue = (value: unknown, fallback: number, name: string) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      throw new UsersServiceError(400, `${name} debe ser un entero positivo.`);
    }
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1) {
      throw new UsersServiceError(400, `${name} debe ser un entero positivo.`);
    }
    return number;
  };
  const page = parsePageValue(query.page, 1, "page");
  const limit = parsePageValue(query.limit, 25, "limit");
  if (limit > 100) {
    throw new UsersServiceError(400, "limit no puede ser mayor que 100.");
  }
  return findUsersDirectory({
    ...(typeof search === "string" && search.trim()
      ? { search: search.trim() }
      : {}),
    ...(role ? { role } : {}),
    skip: (page - 1) * limit,
    take: limit,
  }).then((result) => ({ ...result, page, limit }));
};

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

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const authenticatedUserWithPassword = async (
  userId: string,
  password: unknown,
) => {
  if (typeof password !== "string" || !password || bcrypt.truncates(password)) {
    throw new UsersServiceError(400, "Debes enviar tu contraseña actual.");
  }
  const user = await findUserById(userId);
  if (!user || !user.isActive) {
    throw new UsersServiceError(404, "No se encontró la cuenta.");
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new UsersServiceError(401, "La contraseña actual no es correcta.");
  }
  return user;
};

export const changeOwnName = async (userId: string, input: unknown) => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const name = validateName((input as Record<string, unknown>).name);
  const updated = await updateUserName(userId, name);
  return { id: updated.id, name: updated.name, email: updated.email };
};

export const changeOwnPassword = async (userId: string, input: unknown) => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const data = input as Record<string, unknown>;
  await authenticatedUserWithPassword(userId, data.currentPassword);
  const newPassword = data.newPassword;
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 12 ||
    Buffer.byteLength(newPassword, "utf8") > 72 ||
    bcrypt.truncates(newPassword)
  ) {
    throw new UsersServiceError(
      400,
      "La nueva contraseña debe tener entre 12 y 72 bytes.",
    );
  }
  if (newPassword === data.currentPassword) {
    throw new UsersServiceError(
      400,
      "La nueva contraseña debe ser diferente a la actual.",
    );
  }
  await updateUserPassword(userId, await bcrypt.hash(newPassword, 12));
};

const sendEmailChangeCode = async (email: string, code: string) => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new UsersServiceError(
      503,
      "El cambio de correo aún no está habilitado: falta configurar el envío de correo.",
    );
  }
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Confirma el cambio de correo de Indeportes Jornada",
        text: `Tu código de confirmación es ${code}. Vence en 15 minutos. Si no solicitaste este cambio, ignora este mensaje.`,
      }),
    });
  } catch {
    throw new UsersServiceError(
      502,
      "No se pudo conectar con el servicio de correo. Intenta más tarde.",
    );
  }
  if (!response.ok) {
    throw new UsersServiceError(
      502,
      "No se pudo enviar el correo de confirmación. Revisa la configuración de correo.",
    );
  }
};

export const requestOwnEmailChange = async (userId: string, input: unknown) => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const data = input as Record<string, unknown>;
  const user = await authenticatedUserWithPassword(userId, data.currentPassword);
  if (
    typeof data.email !== "string" ||
    !data.email.trim() ||
    data.email.length > 191 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
  ) {
    throw new UsersServiceError(400, "Debes enviar un correo válido.");
  }
  const email = data.email.trim().toLowerCase();
  if (
    user.emailChangeLastSentAt &&
    Date.now() - user.emailChangeLastSentAt.getTime() < 60_000
  ) {
    throw new UsersServiceError(
      429,
      "Espera un minuto antes de solicitar otro código de correo.",
    );
  }
  if (email === user.email) {
    throw new UsersServiceError(400, "Ese ya es el correo de tu cuenta.");
  }
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new UsersServiceError(409, "Ese correo ya está asociado a una cuenta.");
  }
  const pending = await findUserByPendingEmail(email);
  if (pending && pending.id !== userId) {
    throw new UsersServiceError(409, "Ese correo ya tiene una solicitud pendiente.");
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const codeHash = sha256(code);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await savePendingEmailChange({ id: userId, email, codeHash, expiresAt });
  try {
    await sendEmailChangeCode(email, code);
  } catch (error) {
    await clearPendingEmailChange(userId);
    throw error;
  }
};

export const confirmOwnEmailChange = async (userId: string, input: unknown) => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new UsersServiceError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const code = (input as Record<string, unknown>).code;
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    throw new UsersServiceError(400, "El código debe tener 6 dígitos.");
  }
  const pending = await findPendingEmailChangeForUser(userId);
  if (!pending?.pendingEmail || !pending.emailChangeCodeHash) {
    throw new UsersServiceError(400, "No tienes un cambio de correo pendiente.");
  }
  if (
    !pending.emailChangeExpiresAt ||
    pending.emailChangeExpiresAt <= new Date()
  ) {
    await clearPendingEmailChange(userId);
    throw new UsersServiceError(400, "El código venció. Solicita uno nuevo.");
  }
  if (pending.emailChangeAttempts >= 5) {
    throw new UsersServiceError(
      429,
      "Se agotaron los intentos. Solicita un código nuevo.",
    );
  }

  const providedHash = Buffer.from(sha256(code), "hex");
  const storedHash = Buffer.from(pending.emailChangeCodeHash, "hex");
  if (
    providedHash.length !== storedHash.length ||
    !timingSafeEqual(providedHash, storedHash)
  ) {
    await incrementEmailChangeAttempts(userId);
    throw new UsersServiceError(400, "El código de confirmación no es correcto.");
  }

  try {
    const result = await confirmPendingEmailChange({
      id: userId,
      email: pending.pendingEmail,
      codeHash: pending.emailChangeCodeHash,
    });
    if (result.count !== 1) {
      throw new UsersServiceError(400, "El código ya no es válido. Solicita uno nuevo.");
    }
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      await clearPendingEmailChange(userId);
      throw new UsersServiceError(409, "Ese correo ya está asociado a una cuenta.");
    }
    throw error;
  }
  return { email: pending.pendingEmail };
};
