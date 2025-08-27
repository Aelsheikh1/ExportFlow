
"use server";

import { cache } from "react";
import { cookies } from "next/headers";
import type { Session, User } from "lucia";
import { lucia } from "./lucia";

type ValidationResult = 
  | { user: User; session: Session }
  | { user: null; session: null };

/**
 * Validates the request and returns the user and session.
 * This should be used for read-only operations like rendering pages.
 * It's cached to avoid re-validating on every component render.
 */
export const validateRequest = cache(
  async (): Promise<ValidationResult> => {
    try {
      const cookieStore = await cookies();
      const sessionId = cookieStore.get(lucia.sessionCookieName)?.value ?? null;
      if (!sessionId) {
        return { user: null, session: null };
      }

      const result = await lucia.validateSession(sessionId);

      // next.js throws when you attempt to set cookie when rendering page
      try {
        if (result.session && result.session.fresh) {
          const sessionCookie = lucia.createSessionCookie(result.session.id);
          cookieStore.set(
            sessionCookie.name,
            sessionCookie.value,
            sessionCookie.attributes
          );
        }
        if (!result.session) {
          const sessionCookie = lucia.createBlankSessionCookie();
          cookieStore.set(
            sessionCookie.name,
            sessionCookie.value,
            sessionCookie.attributes
          );
        }
      } catch {}

      return result;
    } catch (error) {
      console.error("Session validation failed:", error);
      return { user: null, session: null };
    }
  }
);

/**
 * Validates the request and returns the user and session.
 * This should be used for server actions that perform mutations.
 * It is NOT cached to ensure the latest session state is always used.
 */
export const validateRequestAction = async (): Promise<ValidationResult> => {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(lucia.sessionCookieName)?.value ?? null;
    if (!sessionId) {
      return { user: null, session: null };
    }

    const result = await lucia.validateSession(sessionId);

    try {
      if (result.session && result.session.fresh) {
        const sessionCookie = lucia.createSessionCookie(result.session.id);
        cookieStore.set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes
        );
      }
      if (!result.session) {
        const sessionCookie = lucia.createBlankSessionCookie();
        cookieStore.set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes
        );
      }
    } catch (e) {
      console.error("Failed to set session cookie in action:", e);
    }

    return result;
  } catch (error) {
    console.error("Action session validation failed:", error);
    return { user: null, session: null };
  }
};
