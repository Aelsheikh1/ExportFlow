

"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, Bot, CornerDownLeft, Loader2, User } from "lucide-react";
import { analyzeDataAction } from "@/app/actions";
import type { AnalyzeDataOutput } from "@/lib/types";

// A simple markdown renderer
const SimpleMarkdown: React.FC<{ text: string }> = ({ text }) => {
    const html = text
      .replace(/(\*\*|__)(.*?)\1/g, '<strong>$2</strong>') // Bold
      .replace(/(\*|_)(.*?)\1/g, '<em>$2</em>')         // Italic
      .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>') // Code blocks
      .replace(/`([^`]+)`/g, '<code>$1</code>')         // Inline code
      .replace(/\n/g, '<br />');                          // Newlines
  
    return <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: html }} />;
};

export function Qonsol() {
  const [query, setQuery] = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleAsk = () => {
    if (!query.trim()) return;
    setError(null);
    setResult(null);
    setLastQuery(query);

    startTransition(async () => {
      const response = await analyzeDataAction(query);
      if (response.success && response.analysis?.response) {
        setResult(response.analysis.response);
      } else {
        setError(response.message || "An unknown error occurred.");
      }
      setQuery("");
    });
  };

  const handleKeyPress = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleAsk();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          Qonsol
        </CardTitle>
        <CardDescription>
          Your AI-powered assistant for ExportFlow. Ask about your data or how to use the app.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isPending && (
            <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-start gap-4 text-muted-foreground">
                    <User className="h-6 w-6" />
                    <div className="flex-1 mt-1">{lastQuery}</div>
                </div>
                <div className="flex items-start gap-4">
                    <div className="p-1 bg-primary/10 rounded-full mt-1"><Bot className="h-5 w-5 text-primary"/></div>
                    <div className="flex-1 space-y-2 mt-1">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                </div>
            </div>
        )}

        {error && (
            <Alert variant="destructive">
                <AlertTitle>Analysis Failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}

        {result && !isPending && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <div className="flex items-start gap-4">
                    <User className="h-6 w-6 text-muted-foreground" />
                    <div className="flex-1 mt-1 font-medium">{lastQuery}</div>
                </div>
                <div className="flex items-start gap-4">
                     <div className="p-1.5 bg-primary/10 rounded-full mt-1 shrink-0">
                        <Bot className="h-5 w-5 text-primary"/>
                    </div>
                    <div className="flex-1 space-y-2 pt-1">
                        <SimpleMarkdown text={result} />
                    </div>
                </div>
            </div>
        )}

        <div className="flex gap-2 pt-2">
          <Input
            placeholder='e.g., "How many orders to Egypt?"'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isPending}
          />
          <Button onClick={handleAsk} disabled={isPending || !query.trim()}>
            {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
                <CornerDownLeft className="mr-2 h-4 w-4" />
            )}
            Ask
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
