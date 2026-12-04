import type { RequestHandler } from "express";
import {
  UsersServiceError,
  approveContractorRegistration,
  changeOwnName,
  changeOwnPassword,
  confirmOwnEmailChange,
  createContractorAccount,
  createGuardAccount,
  getPendingContractorRegistrations,
  getUsersDirectory,
  rejectContractorRegistration,
  requestOwnEmailChange,
  submitContractorRegistration,
} from "./users.service.js";

export const getUsersDirectoryController: RequestHandler = async (req, res) => {
  try {
    const result = await getUsersDirectory(req.query);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo consultar el directorio de usuarios:", error);
    res.status(500).json({ message: "No se pudieron consultar los usuarios." });
  }
};

export const changeOwnNameController: RequestHandler = async (req, res) => {
  try {
    const auth = res.locals.auth as { userId: string };
    const user = await changeOwnName(auth.userId, req.body);
    res.status(200).json({ data: user });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo actualizar el nombre de la cuenta:", error);
    res.status(500).json({ message: "No se pudo actualizar el nombre." });
  }
};

export const changeOwnPasswordController: RequestHandler = async (req, res) => {
  try {
    const auth = res.locals.auth as { userId: string };
    await changeOwnPassword(auth.userId, req.body);
    res.status(200).json({ message: "La contraseña fue actualizada." });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo cambiar la contraseña:", error);
    res.status(500).json({ message: "No se pudo actualizar la contraseña." });
  }
};

export const requestOwnEmailChangeController: RequestHandler = async (req, res) => {
  try {
    const auth = res.locals.auth as { userId: string };
    await requestOwnEmailChange(auth.userId, req.body);
    res.status(200).json({
      message: "Enviamos un código de confirmación al nuevo correo.",
    });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo solicitar el cambio de correo:", error);
    res.status(500).json({ message: "No se pudo solicitar el cambio de correo." });
  }
};

export const confirmOwnEmailChangeController: RequestHandler = async (req, res) => {
  try {
    const auth = res.locals.auth as { userId: string };
    const result = await confirmOwnEmailChange(auth.userId, req.body);
    res.status(200).json({
      data: result,
      message: "El correo de tu cuenta fue actualizado.",
    });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo confirmar el cambio de correo:", error);
    res.status(500).json({ message: "No se pudo confirmar el cambio de correo." });
  }
};

export const submitContractorRegistrationController: RequestHandler = async (req, res) => {
  try {
    const registration = await submitContractorRegistration(req.body);
    res.status(201).json({
      data: { name: registration.name, email: registration.email, contractorId: registration.contractorId },
      message: "Solicitud recibida. El administrador debe aprobarla antes de que puedas iniciar sesión.",
    });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo recibir la solicitud del contratista:", error);
    res.status(500).json({ message: "No se pudo enviar la solicitud de registro." });
  }
};

export const getPendingContractorRegistrationsController: RequestHandler = async (_req, res) => {
  try {
    const registrations = await getPendingContractorRegistrations();
    res.status(200).json({ data: registrations, total: registrations.length });
  } catch (error) {
    console.error("No se pudieron consultar las solicitudes de contratistas:", error);
    res.status(500).json({ message: "No se pudieron consultar las solicitudes." });
  }
};

export const approveContractorRegistrationController: RequestHandler = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (typeof userId !== "string") {
      res.status(400).json({ message: "El identificador de la solicitud no es válido." });
      return;
    }
    await approveContractorRegistration(userId);
    res.status(200).json({ message: "Solicitud aprobada. El contratista ya puede iniciar sesión." });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo aprobar la solicitud del contratista:", error);
    res.status(500).json({ message: "No se pudo aprobar la solicitud." });
  }
};

export const rejectContractorRegistrationController: RequestHandler = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (typeof userId !== "string") {
      res.status(400).json({ message: "El identificador de la solicitud no es válido." });
      return;
    }
    await rejectContractorRegistration(userId);
    res.status(200).json({ message: "Solicitud rechazada." });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo rechazar la solicitud del contratista:", error);
    res.status(500).json({ message: "No se pudo rechazar la solicitud." });
  }
};

export const createContractorAccountController: RequestHandler = async (req, res) => {
  try {
    const user = await createContractorAccount(req.body);
    res.status(201).json({ data: user });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }

    console.error("No se pudo crear la cuenta del contratista:", error);
    res.status(500).json({ message: "No se pudo crear la cuenta del contratista." });
  }
};

export const createGuardAccountController: RequestHandler = async (req, res) => {
  try {
    const user = await createGuardAccount(req.body);
    res.status(201).json({ data: user });
  } catch (error) {
    if (error instanceof UsersServiceError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    console.error("No se pudo crear la cuenta del vigilante:", error);
    res.status(500).json({ message: "No se pudo crear la cuenta del vigilante." });
  }
};
