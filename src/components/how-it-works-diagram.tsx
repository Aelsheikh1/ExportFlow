
"use client"

import { useState } from 'react';
import { 
    FileText, 
    ThumbsUp, 
    Package, 
    Stamp, 
    Landmark, 
    Anchor, 
    ShieldCheck, 
    Truck, 
    Building,
    Replace,
    ChevronsRight,
    ArrowDown,
    FileBadge,
    CheckCircle,
    FileSignature,
    FileKey,
    Banknote
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from './ui/card';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';

const FlowNode = ({ icon, label, subtext, className }: { icon: React.ReactNode, label: string, subtext?: string, className?: string }) => (
    <div className={cn(`p-3 rounded-lg bg-card text-card-foreground border-2 shadow-md flex items-center gap-3 w-60`, className)}>
        <div className="p-2 rounded-md bg-muted">
            {icon}
        </div>
        <div className="flex flex-col">
            <span className="font-semibold text-sm">{label}</span>
            {subtext && <span className="text-xs text-muted-foreground">{subtext}</span>}
        </div>
    </div>
);

const DocumentItem = ({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) => (
    <li className="flex items-start gap-4">
        <div className="p-2 bg-muted rounded-full mt-1">
            {icon}
        </div>
        <div>
            <h4 className="font-semibold">{title}</h4>
            <p className="text-sm text-muted-foreground">{description}</p>
        </div>
    </li>
);

const Connector = () => (
    <div className="flex items-center justify-center h-12">
        <ArrowDown className="h-6 w-6 text-muted-foreground/50" />
    </div>
);

const EgyptianOriginFlow = () => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-4"
    >
        <div className="flex flex-col items-center">
            <FlowNode icon={<Stamp />} label="Legalization (Egy)" subtext="Arab League Association" className="border-primary text-primary" />
            <Connector />
            <FlowNode icon={<Anchor />} label="Shipping" subtext="EXW or CIF" />
            <Connector />
            <FlowNode icon={<ShieldCheck />} label="Insurance" />
            <Connector />
            <FlowNode icon={<Landmark />} label="Clearance" subtext="Always by us" />
            <Connector />
            <FlowNode icon={<Truck />} label="Departure to Arrival" />
        </div>
        <Card>
            <CardHeader>
                <CardTitle>Required Documents</CardTitle>
                <CardDescription>Documents needed for the Egyptian Origin workflow.</CardDescription>
            </CardHeader>
            <CardContent>
                <ul className="space-y-4">
                    <DocumentItem icon={<FileBadge className="h-5 w-5 text-primary"/>} title="Factory VAT Certificate" description="Official VAT registration document of the manufacturer."/>
                    <DocumentItem icon={<Building className="h-5 w-5 text-primary"/>} title="Factory Registration" description="Commercial registration or industrial license for the factory."/>
                    <DocumentItem icon={<CheckCircle className="h-5 w-5 text-primary"/>} title="Authorization Letter" description="A letter from the factory authorizing the export of goods, including description and quantity."/>
                </ul>
            </CardContent>
        </Card>
    </motion.div>
);

const ReExportFlow = () => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="space-y-4"
    >
        <div className="flex flex-col items-center">
            <FlowNode icon={<Stamp />} label="Legalization (Re-export)" subtext="Chamber of Commerce" className="border-accent text-accent"/>
            <Connector />
            <FlowNode icon={<Anchor />} label="Shipping" subtext="EXW or CIF" />
            <Connector />
            <FlowNode icon={<ShieldCheck />} label="Insurance" />
            <Connector />
            <FlowNode icon={<Landmark />} label="Clearance" subtext="Always by us" />
            <Connector />
            <FlowNode icon={<Truck />} label="Departure to Arrival" />
        </div>
         <Card>
            <CardHeader>
                <CardTitle>Required Documents</CardTitle>
                <CardDescription>Documents needed for the Re-export workflow.</CardDescription>
            </CardHeader>
            <CardContent>
                 <ul className="space-y-4">
                    <DocumentItem icon={<FileText className="h-5 w-5 text-accent"/>} title="Original Commercial Invoice" description="The invoice from the original supplier of the goods."/>
                    <DocumentItem icon={<Package className="h-5 w-5 text-accent"/>} title="Original Packing List" description="The packing list from the original supplier."/>
                </ul>
            </CardContent>
        </Card>
    </motion.div>
);


export default function HowItWorksDiagram() {
    const [selectedPath, setSelectedPath] = useState<'egy' | 're-export'>('egy');

    return (
        <div className="w-full h-full p-4 md:p-8 overflow-auto bg-muted/30 rounded-lg">
            <div className="relative flex flex-col items-center">
                
                {/* Top Shared Path */}
                <FlowNode icon={<FileSignature />} label="Generate Quotation" />
                <Connector />
                <FlowNode icon={<ThumbsUp />} label="Client Confirmation" />
                <Connector />
                <FlowNode icon={<FileKey />} label="Generate Proforma Invoice" />
                <Connector />
                <FlowNode icon={<Banknote />} label="Receive Payment" subtext="e.g. SWIFT Uploaded" />
                <Connector />
                <FlowNode icon={<Package />} label="Goods Prep & Labels" />
                <Connector />
                <FlowNode icon={<ChevronsRight />} label="Document Preparation" />
                
                {/* Branching Buttons */}
                <div className="flex w-full justify-around h-24 my-4 items-center">
                    <button 
                        onClick={() => setSelectedPath('egy')} 
                        className={cn(
                            "flex items-center gap-2 p-3 border-2 rounded-lg transition-all transform hover:scale-105",
                            selectedPath === 'egy' ? 'border-primary bg-primary/10' : 'border-dashed opacity-50 hover:opacity-100'
                        )}
                    >
                        <Building className="h-5 w-5 text-primary" />
                        <span className="text-sm font-medium text-primary">Egyptian Origin Path</span>
                    </button>
                    <button 
                        onClick={() => setSelectedPath('re-export')}
                        className={cn(
                            "flex items-center gap-2 p-3 border-2 rounded-lg transition-all transform hover:scale-105",
                            selectedPath === 're-export' ? 'border-accent bg-accent/10' : 'border-dashed opacity-50 hover:opacity-100'
                        )}
                    >
                        <Replace className="h-5 w-5 text-accent" />
                        <span className="text-sm font-medium text-accent">Re-export Path</span>
                    </button>
                </div>
                
                {/* Dynamic Flow based on selection */}
                <AnimatePresence mode="wait">
                    {selectedPath === 'egy' ? <EgyptianOriginFlow key="egy" /> : <ReExportFlow key="re-export" />}
                </AnimatePresence>

            </div>
        </div>
    );
}
