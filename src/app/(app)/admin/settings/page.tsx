
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";

export default function GeneralAdminSettingsPage() {
  return (
    <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5"/> General Settings</CardTitle>
            <CardDescription>
              This section is reserved for future global application settings. For now, please use the navigation on the left to manage specific settings like company info, dropdowns, and HS codes.
            </CardDescription>
          </CardHeader>
        </Card>
    </div>
  )
}
