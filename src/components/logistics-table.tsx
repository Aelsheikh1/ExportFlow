
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, MoveRight, ClipboardList, CalendarDays } from 'lucide-react';
import type { ExportOrderForList, CalendarEvent } from '@/lib/types';
import { getOrderSteps } from './digital-twin/timeline-logic';
import { TodaysListDialog } from './todays-list-dialog';
import { getCalendarEventsAction } from '@/app/actions';
import { Skeleton } from './ui/skeleton';

interface LogisticsTableProps {
  initialOrders: ExportOrderForList[];
  initialEvents: CalendarEvent[];
}

export function LogisticsTable({ initialOrders, initialEvents }: LogisticsTableProps) {
  const [orders, setOrders] = useState<ExportOrderForList[] | null>(initialOrders);
  const [events, setEvents] = useState<CalendarEvent[] | null>(initialEvents);
  const [searchTerm, setSearchTerm] = useState('');
  const [isTodaysListOpen, setTodaysListOpen] = useState(false);

  useEffect(() => {
    setOrders(initialOrders);
    setEvents(initialEvents);
  }, [initialOrders, initialEvents]);

  const handleEventsChange = (newEvents: CalendarEvent[]) => {
    setEvents(newEvents);
  };
  
  if (!orders || !events) {
    return (
        <div className="space-y-6">
             <div>
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-4 w-1/2 mt-2" />
            </div>
            <div className="flex justify-between items-center">
                <Skeleton className="h-10 w-1/4" />
                <Skeleton className="h-10 w-1/5" />
            </div>
            <Skeleton className="h-[400px] w-full" />
        </div>
    )
  }

  const filteredOrders = orders.filter((order) => {
    const term = searchTerm.toLowerCase();
    const { currentStep, nextStep } = getOrderSteps(order.data);
    return (
      order.orderCode.toLowerCase().includes(term) ||
      order.clientName.toLowerCase().includes(term) ||
      order.status.toLowerCase().includes(term) ||
      order.destinationCountry.toLowerCase().includes(term) ||
      currentStep.toLowerCase().includes(term) ||
      nextStep.toLowerCase().includes(term)
    );
  });

  return (
    <>
      <div className="flex justify-between items-start">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">Export Logistics Hub</h2>
            <p className="text-muted-foreground">
                Manage all operational and logistical tasks for confirmed orders.
            </p>
        </div>
          <Button onClick={() => setTodaysListOpen(true)} className="bg-green-600 hover:bg-green-700">
            <CalendarDays className="mr-2 h-4 w-4"/>
            Today's List
        </Button>
      </div>
      <Card>
      <CardContent className="pt-6">
          <div className="flex justify-end mb-4">
              <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                  type="search"
                  placeholder="Search orders..."
                  className="pl-8 sm:w-[300px]"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
              />
              </div>
          </div>
          <div className="rounded-md border">
          <Table>
          <TableHeader>
              <TableRow>
              <TableHead>Order Code</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead>Current Step</TableHead>
              <TableHead>Next Step</TableHead>
              <TableHead className="text-right">Actions</TableHead>
              </TableRow>
          </TableHeader>
          <TableBody>
              {filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                  const { currentStep, nextStep } = getOrderSteps(order.data);
                  return (
                      <TableRow key={order.id}>
                      <TableCell className="font-mono">
                          <Link href={`/export-logistics/${order.id}`} className="hover:underline text-primary">
                              {order.orderCode}
                          </Link>
                      </TableCell>
                      <TableCell>{order.clientName}</TableCell>
                      <TableCell>{order.destinationCountry}</TableCell>
                      <TableCell>
                          <Badge variant="secondary" className="font-medium">{currentStep}</Badge>
                      </TableCell>
                      <TableCell>
                          <div className="flex items-center gap-2 text-muted-foreground">
                              <MoveRight className="h-4 w-4 text-primary" />
                              <span>{nextStep}</span>
                          </div>
                      </TableCell>
                      <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                              <Link href={`/export-logistics/${order.id}`}>
                                  <ClipboardList className="mr-2 h-4 w-4" />
                                  Manage Logistics
                              </Link>
                          </Button>
                      </TableCell>
                      </TableRow>
                  )
              })
              ) : (
              <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                  No orders found matching your criteria.
                  </TableCell>
              </TableRow>
              )}
          </TableBody>
          </Table>
          </div>
      </CardContent>
      </Card>
      <TodaysListDialog
        isOpen={isTodaysListOpen}
        onOpenChange={setTodaysListOpen}
        allEvents={events}
      />
    </>
  );
}
