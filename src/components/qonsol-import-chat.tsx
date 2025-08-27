'use client';

import { useState, useTransition, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, CornerDownLeft, Loader2, User, X, MessageSquare, AlertCircle, Ship } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { analyzeImportData } from '@/ai/flows/analyze-import-data-flow';
import { ScrollArea } from './ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';

const SimpleMarkdown: React.FC<{ text: string }> = ({ text }) => {
    const router = useRouter();

    const handleLinkClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const target = e.target as HTMLElement;
        if (target.tagName === 'A' && target.hasAttribute('href')) {
            const href = target.getAttribute('href');
            if (href && href.startsWith('/')) {
                e.preventDefault();
                router.push(href);
            }
        }
    };

    const html = text
      .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="text-primary font-medium hover:underline">$1</a>')
      .replace(/(\*\*|__)(.*?)\1/g, '<strong>$2</strong>')
      .replace(/`([^`]+)`/g, '<code class="bg-muted text-foreground p-1 rounded-sm">$1</code>')
      .replace(/(\r\n|\n|\r)/g, '<br />');

    return (
        <div 
            className="prose prose-sm dark:prose-invert max-w-none text-sm" 
            dangerouslySetInnerHTML={{ __html: html }}
            onClick={handleLinkClick}
        />
    );
};

type Message = {
    role: 'user' | 'assistant' | 'error';
    content: string;
}

export function QonsolImportChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAsk = () => {
    if (!query.trim()) return;
    const newMessages: Message[] = [...messages, { role: 'user', content: query }];
    setMessages(newMessages);
    const currentQuery = query;
    setQuery("");

    startTransition(async () => {
      const response = await analyzeImportData(currentQuery);
      if (response.response) {
        const role = response.response.startsWith('❌') ? 'error' : 'assistant';
        setMessages([...newMessages, { role, content: response.response }]);
      } else {
        setMessages([...newMessages, { role: 'error', content: "An unknown error occurred." }]);
      }
    });
  };

  const handleKeyPress = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleAsk();
    }
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
        setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <motion.div
            className="fixed bottom-24 right-6 z-50"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
        >
            <Button size="icon" className="rounded-full h-14 w-14 shadow-lg bg-indigo-600 hover:bg-indigo-700">
                <AnimatePresence>
                {isOpen ? (
                    <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 90 }}><X className="h-6 w-6" /></motion.div>
                ) : (
                    <motion.div initial={{ scale: 0, rotate: 90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: -90 }}><Ship className="h-6 w-6" /></motion.div>
                )}
                </AnimatePresence>
            </Button>
        </motion.div>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-[400px] h-[60vh] p-0 flex flex-col shadow-2xl rounded-2xl mr-4 mb-2">
        <header className="p-4 border-b bg-muted/50 rounded-t-2xl">
            <h3 className="font-bold flex items-center gap-2 text-lg text-indigo-700 dark:text-indigo-400">
                <Ship className="h-5 w-5"/>
                Import Assistant
            </h3>
            <p className="text-sm text-muted-foreground">Your AI assistant for the ImportFlow App</p>
        </header>
        
        <ScrollArea className="flex-1 p-4">
            <div className="space-y-6">
            {messages.length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-8">
                    <p>Ask about your import orders.</p>
                    <p className="mt-2">e.g., "Show me imports from China" or "How many orders are awaiting customs?"</p>
                </div>
            )}
            {messages.map((message, index) => (
              <div key={index} className={cn("flex items-start gap-3", message.role === 'user' ? "justify-end" : "")}>
                {message.role === 'assistant' && <div className="p-1.5 bg-indigo-500/10 rounded-full mt-1 shrink-0"><Bot className="h-5 w-5 text-indigo-500"/></div>}
                {message.role === 'error' && <div className="p-1.5 bg-destructive/10 rounded-full mt-1 shrink-0"><AlertCircle className="h-5 w-5 text-destructive"/></div>}
                
                <div className={cn("p-3 rounded-lg max-w-[80%]", {
                    "bg-primary text-primary-foreground": message.role === 'user',
                    "bg-muted": message.role === 'assistant',
                    "bg-destructive/10 text-destructive": message.role === 'error',
                })}>
                    <SimpleMarkdown text={message.content} />
                </div>

                {message.role === 'user' && <div className="p-1.5 bg-muted rounded-full mt-1 shrink-0"><User className="h-5 w-5 text-foreground"/></div>}
              </div>
            ))}

            {isPending && (
                <div className="flex items-start gap-3">
                    <div className="p-1.5 bg-indigo-500/10 rounded-full mt-1 shrink-0"><Bot className="h-5 w-5 text-indigo-500"/></div>
                    <div className="p-3 rounded-lg bg-muted flex items-center">
                        <Loader2 className="h-4 w-4 animate-spin mr-2"/>
                        Thinking...
                    </div>
                </div>
            )}
            </div>
        </ScrollArea>

        <footer className="p-4 border-t bg-muted/50 rounded-b-2xl">
            <div className="flex gap-2">
                <Input
                    ref={inputRef}
                    placeholder="Ask about imports..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={isPending}
                    className="bg-background"
                />
                <Button onClick={handleAsk} disabled={isPending || !query.trim()}>
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CornerDownLeft className="h-4 w-4" />}
                </Button>
            </div>
        </footer>
      </PopoverContent>
    </Popover>
  );
}
