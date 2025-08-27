
"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MoreHorizontal, PlusCircle, Search, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { HsCodeDialog } from "./hs-code-dialog";
import type { HsCode } from "@/lib/types";
import { deleteHsCodeAction } from "@/app/actions";
import { useToast } from "@/hooks/use-toast";

interface HsCodesTableProps {
  initialHsCodes: HsCode[];
}

export function HsCodesTable({ initialHsCodes }: HsCodesTableProps) {
  const { toast } = useToast();
  const [hsCodes, setHsCodes] = useState(initialHsCodes);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingHsCode, setEditingHsCode] = useState<HsCode | undefined>(undefined);

  const handleOpenDialog = (hsCode?: HsCode) => {
    setEditingHsCode(hsCode);
    setIsDialogOpen(true);
  };

  const handleSuccess = (newOrUpdatedCode: HsCode) => {
    const isEditing = hsCodes.some(h => h.id === newOrUpdatedCode.id);
    if (isEditing) {
      setHsCodes(hsCodes.map(h => h.id === newOrUpdatedCode.id ? newOrUpdatedCode : h));
    } else {
      setHsCodes([...hsCodes, newOrUpdatedCode].sort((a,b) => a.code.localeCompare(b.code)));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this HS Code? This cannot be undone.")) {
        return;
    }
    const result = await deleteHsCodeAction(id);
    if (result.success) {
      toast({ title: "HS Code Deleted", description: result.message });
      setHsCodes(hsCodes.filter(h => h.id !== id));
    } else {
      toast({ variant: "destructive", title: "Deletion Failed", description: result.message });
    }
  };

  const filteredHsCodes = hsCodes.filter(code =>
    code.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    code.englishDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
    code.arabicDescription.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>HS Codes</CardTitle>
            <CardDescription>Manage Harmonized System codes and their tariff descriptions.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search codes or descriptions..."
                className="pl-8 sm:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add HS Code
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>HS Code</TableHead>
                <TableHead>English Description</TableHead>
                <TableHead>Arabic Description</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredHsCodes.map((hsCode) => (
                <TableRow key={hsCode.id}>
                  <TableCell className="font-mono">{hsCode.code}</TableCell>
                  <TableCell>{hsCode.englishDescription}</TableCell>
                  <TableCell className="font-arabic text-right">{hsCode.arabicDescription}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => handleOpenDialog(hsCode)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(hsCode.id)}>
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <HsCodeDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSuccess={handleSuccess}
        hsCode={editingHsCode}
      />
    </>
  );
}
