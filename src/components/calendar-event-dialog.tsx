
'use client';

import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { CalendarEvent } from '@/lib/types';
import { Loader2, Calendar as CalendarIcon, Palette, Trash2, CheckCircle } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { cn } from '@/lib/utils';
import { Textarea } from './ui/textarea';
import { Calendar } from './ui/calendar';
import { Separator } from './ui/separator';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';

const eventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters.'),
  start: z.date({ required_error: 'A start date is required.' }),
  end: z.date().optional(),
  description: z.string().optional(),
  color: z.string().optional(),
});

type EventFormValues = z.infer<typeof eventSchema>;

interface CalendarEventDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: (event: Partial<CalendarEvent>) => void;
  onDelete?: (eventId: string) => void;
  event?: Partial<CalendarEvent> | null;
}

const colors = [
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Purple', value: '#8b5cf6' },
];

export function CalendarEventDialog({ isOpen, onOpenChange, onSuccess, onDelete, event }: CalendarEventDialogProps) {
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = !!event?.id;

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
  });

  useEffect(() => {
    if (isOpen) {
      if (event) {
        form.reset({
            title: event.title || '',
            start: event.start ? new Date(event.start) : new Date(),
            end: event.end ? new Date(event.end) : undefined,
            description: event.extendedProps?.description || '',
            color: event.backgroundColor || colors[0].value,
        });
      } else {
        form.reset({
            title: '',
            start: new Date(),
            end: undefined,
            description: '',
            color: colors[0].value
        });
      }
    }
  }, [isOpen, event, form]);

  const onSubmit = async (values: EventFormValues) => {
    setIsSaving(true);
    const eventData: Partial<CalendarEvent> = {
        id: event?.id,
        title: values.title,
        start: values.start,
        end: values.end,
        allDay: !values.end,
        backgroundColor: values.color,
        borderColor: values.color,
        extendedProps: {
            description: values.description,
            type: 'custom',
        }
    };
    onSuccess(eventData);
    setIsSaving(false);
  };
  
  const handleDelete = () => {
    if (isEditMode && onDelete) {
      onDelete(event!.id!);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            {isEditMode ? 'Edit Event' : 'Add New Event'}
          </DialogTitle>
          <DialogDescription>
            Fill in the details for your calendar event.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="px-6 space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Title</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />

                 <FormField control={form.control} name="start" render={({ field }) => (
                    <FormItem className="flex flex-col"><FormLabel>Date</FormLabel><Popover><PopoverTrigger asChild>
                        <FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button></FormControl>
                    </PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>
                )} />
                
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description (Optional)</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                )} />

                <FormField control={form.control} name="color" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Palette className="h-4 w-4"/> Event Color</FormLabel>
                      <FormControl>
                          <div className="flex flex-wrap gap-2">
                              {colors.map(color => (
                                  <button type="button" key={color.value} onClick={() => field.onChange(color.value)}
                                      className={cn("h-8 rounded-md border-2 px-3 text-xs flex items-center justify-center", field.value === color.value ? 'border-primary ring-2 ring-ring' : 'border-transparent')}>
                                      <span className="h-4 w-4 rounded-full mr-2" style={{ backgroundColor: color.value }}/>
                                      {color.name}
                                  </button>
                              ))}
                          </div>
                      </FormControl>
                    </FormItem>
                )} />
            </div>
            
            <Separator />

            <DialogFooter className="p-6 pt-4 flex justify-between">
              <div>
                {isEditMode && onDelete && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button type="button" variant="destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Delete Event
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>This will permanently delete this custom event. This action cannot be undone.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete}>Confirm Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <CheckCircle className="mr-2 h-4 w-4"/>
                  {isEditMode ? 'Save Changes' : 'Add Event'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
