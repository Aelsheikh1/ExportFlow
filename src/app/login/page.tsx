
'use client';

import { useActionState, useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import { login } from './actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppLogo } from '@/components/app-logo';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { useRef } from 'react';

function LoginButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
      Login
    </Button>
  );
}

export default function LoginPage() {
  const [state, formAction] = useActionState(login, null);
  const formRef = useRef<HTMLFormElement>(null);

  const handleQuickLogin = (role: 'officer' | 'admin') => {
    if (formRef.current) {
        const usernameInput = formRef.current.elements.namedItem('username') as HTMLInputElement;
        const passwordInput = formRef.current.elements.namedItem('password') as HTMLInputElement;

        if (usernameInput && passwordInput) {
            usernameInput.value = role;
            passwordInput.value = 'password';
            formRef.current.requestSubmit();
        }
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-muted/40">
        <Card className="mx-auto max-w-sm w-full">
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <AppLogo />
              </div>
                <CardTitle className="text-2xl font-headline">Login</CardTitle>
                <CardDescription>Enter your username and password to access your account</CardDescription>
            </CardHeader>
            <CardContent>
                <form ref={formRef} action={formAction} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="username">Username</Label>
                        <Input id="username" name="username" type="text" placeholder="officer" required />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="password">Password</Label>
                        <Input id="password" name="password" type="password" required />
                    </div>
                    {state?.error && (
                        <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Login Failed</AlertTitle>
                            <AlertDescription>{state.error}</AlertDescription>
                        </Alert>
                    )}
                     <div className="flex flex-col gap-2 pt-2">
                        <LoginButton />
                        <Button type="button" variant="outline" onClick={() => handleQuickLogin('officer')}>
                            <LogIn className="mr-2 h-4 w-4" />
                            Quick Login as Officer
                        </Button>
                        <Button type="button" variant="secondary" onClick={() => handleQuickLogin('admin')}>
                            <LogIn className="mr-2 h-4 w-4" />
                            Quick Login as Admin
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    </div>
  );
}
