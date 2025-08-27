
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpCircle } from "lucide-react";
import HowItWorksDiagram from "@/components/how-it-works-diagram";

export default function HowItWorksPage() {
    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline flex items-center gap-2">
                    <HelpCircle className="h-8 w-8" />
                    How It Works
                </h2>
                <p className="text-muted-foreground">
                    A visual guide to the export workflows in the application.
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Export Workflow Diagram</CardTitle>
                    <CardDescription>
                        This diagram illustrates the two primary export paths: Egyptian Origin and Non-Egyptian Origin (Re-export).
                    </CardDescription>
                </CardHeader>
                <CardContent className="h-[70vh] w-full">
                    <HowItWorksDiagram />
                </CardContent>
            </Card>
        </div>
    );
}
