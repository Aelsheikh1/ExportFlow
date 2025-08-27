
"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TimelineStage, GeneratedDocument, UploadedDocument } from "@/lib/types";
import { FileText, Calendar, User, Eye, Download, Printer } from "lucide-react";
import jsPDF from "jspdf";

interface DigitalTwinDetailsSheetProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  stage: TimelineStage | null;
}

const statusColors: { [key: string]: string } = {
    Completed: "border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-400",
    "In Progress": "border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-400",
    Pending: "border-muted-foreground/50 bg-muted-foreground/10 text-muted-foreground",
};

export function DigitalTwinDetailsSheet({ isOpen, onOpenChange, stage }: DigitalTwinDetailsSheetProps) {
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<GeneratedDocument | UploadedDocument | null>(null);

  if (!stage) return null;

  const handleView = (doc: GeneratedDocument | UploadedDocument) => {
    setViewingDoc(doc);
    setIsViewerOpen(true);
  };

  const handleDownload = (doc: GeneratedDocument | UploadedDocument) => {
    if ('content' in doc) { // GeneratedDocument
        const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
        pdf.html(doc.content, {
            callback: (docToSave) => docToSave.save(doc.fileName),
            margin: [40, 40, 40, 40],
            autoPaging: 'text',
            width: 515,
            windowWidth: 800,
        });
    } else { // UploadedDocument
        const link = document.createElement('a');
        link.href = doc.url;
        link.download = doc.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
  };


  return (
    <>
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="font-headline tracking-tight">{stage.name} Details</SheetTitle>
          <SheetDescription>Detailed information and related documents for this stage.</SheetDescription>
        </SheetHeader>
        <div className="py-6 space-y-6">
          <div className="space-y-2">
            <h4 className="font-semibold text-sm">Status</h4>
            <Badge variant="outline" className={statusColors[stage.status]}>{stage.status}</Badge>
          </div>

          {stage.timestamp && (
            <div className="space-y-2">
              <h4 className="font-semibold text-sm">Timestamp</h4>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>{stage.timestamp}</span>
              </div>
            </div>
          )}

          {stage.details?.responsible && (
            <div className="space-y-2">
              <h4 className="font-semibold text-sm">Responsible Party</h4>
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="h-4 w-4" />
                <span>{stage.details.responsible}</span>
              </div>
            </div>
          )}

          {stage.details && Object.keys(stage.details).filter(k => k !== 'responsible').length > 0 && (
             <div className="space-y-2">
              <h4 className="font-semibold text-sm">Additional Details</h4>
              <div className="text-sm text-muted-foreground space-y-1 pl-6">
                {Object.entries(stage.details).map(([key, value]) => (
                    value && key !== 'responsible' && <p key={key}><span className="font-medium text-foreground capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span> {value}</p>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h4 className="font-semibold text-sm">Related Documents</h4>
            {stage.documents && stage.documents.length > 0 ? (
                <div className="p-4 border rounded-md bg-muted/50 space-y-3">
                    {stage.documents.map(doc => (
                        <div key={doc.id} className="flex justify-between items-center bg-background p-2 rounded-md">
                            <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-primary" />
                                <span className="text-sm font-medium">{'fileName' in doc ? doc.fileName : doc.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <Button variant="ghost" size="icon" onClick={() => handleView(doc)}>
                                    <Eye className="h-4 w-4"/>
                                </Button>
                                 <Button variant="ghost" size="icon" onClick={() => handleDownload(doc)}>
                                    <Download className="h-4 w-4"/>
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="p-6 border-2 border-dashed rounded-md text-center">
                    <p className="text-sm text-muted-foreground">No documents are linked to this specific stage.</p>
                </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
    <Dialog open={isViewerOpen} onOpenChange={setIsViewerOpen}>
        <DialogContent className="max-w-4xl h-[90vh]">
            <DialogHeader>
                <DialogTitle>{viewingDoc ? ('fileName' in viewingDoc ? viewingDoc.fileName : viewingDoc.name) : 'Document Viewer'}</DialogTitle>
            </DialogHeader>
            <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                {viewingDoc && 'content' in viewingDoc ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none p-4" dangerouslySetInnerHTML={{ __html: viewingDoc.content }} />
                ) : viewingDoc && 'url' in viewingDoc ? (
                    <iframe src={viewingDoc.url} className="w-full h-full border-0" title="Document" />
                ) : (
                    <p>No document to display.</p>
                )}
            </div>
        </DialogContent>
    </Dialog>
    </>
  );
}
