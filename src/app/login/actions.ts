
"use server";

import { lucia } from "@/lib/auth/lucia";
import { verifyPassword } from "@/lib/auth/utils";
import { db } from "@/lib/db";
import { users, type User } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

interface ActionResult {
    error: string | null;
    success: boolean;
}

export async function login(prevState: ActionResult | null, formData: FormData): Promise<ActionResult> {
    const username = formData.get("username");
    if (typeof username !== "string" || username.length < 3) {
        return { error: "Invalid username", success: false };
    }
    const password = formData.get("password");
    if (typeof password !== "string" || password.length < 1) {
        return { error: "Password is required", success: false };
    }

    let existingUser: User | undefined;

    try {
        existingUser = await db.query.users.findFirst({
            where: eq(users.username, username)
        });

        if (!existingUser) {
            return { error: "Incorrect username or password", success: false };
        }

        const validPassword = await verifyPassword(existingUser.hashedPassword, password);
        if (!validPassword) {
            return { error: "Incorrect username or password", success: false };
        }

        const session = await lucia.createSession(existingUser.id, {});
        const sessionCookie = lucia.createSessionCookie(session.id);
        cookies().set(sessionCookie.name, sessionCookie.value, sessionCookie.attributes);
        
    } catch (e) {
        if (e instanceof Error) {
            console.error(e);
            return { error: e.message, success: false };
        }
        return { error: "An unknown error occurred", success: false };
    }
    
    // Redirect must happen outside the try/catch block
    const destination = existingUser.role === 'admin' ? '/admin' : '/dashboard';
    return redirect(destination);
}
