

import { getCalendarEventsAction } from "@/app/actions";
import { CalendarClient } from "@/components/calendar-client";

export default async function CalendarPage() {
    const initialEvents = await getCalendarEventsAction();

    return <CalendarClient initialEvents={initialEvents} />;
}
