
"use client";

import { motion } from "framer-motion";
import { CheckCircle, Circle, Loader, ClipboardEdit, Factory, Ticket, Anchor, FileCheck2, Truck, PackageCheck, FileSignature, FileKey, Banknote, ShieldCheck, Ship } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { TimelineStage } from "@/lib/types";

interface DigitalTwinFlowProps {
  stages: TimelineStage[];
  onStageClick: (stage: TimelineStage) => void;
}

const stageIcons: Record<string, React.ElementType> = {
    "Order Placed": ClipboardEdit,
    "Quoted": FileSignature,
    "Confirmed": ShieldCheck,
    "PI Generated": FileKey,
    "Payment Received": Banknote,
    "SO Generated": ClipboardEdit,
    "Production": Factory,
    "At Port/Airport": Anchor,
    "Customs Cleared": FileCheck2,
    "Shipping": Ship,
    "In Transit": Truck,
    "Delivered": PackageCheck,
};

const statusConfig = {
  Completed: { icon: CheckCircle, color: "text-green-500", line: "bg-green-500" },
  "In Progress": { icon: Loader, color: "text-blue-500 animate-spin", line: "bg-blue-500" },
  Pending: { icon: Circle, color: "text-muted-foreground", line: "bg-border" },
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
        type: "spring",
        stiffness: 100,
    }
  },
};

export function DigitalTwinFlow({ stages, onStageClick }: DigitalTwinFlowProps) {
  return (
    <TooltipProvider delayDuration={100}>
      <motion.div
        className="flex items-center justify-between w-full"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {stages.map((stage, index) => {
          const { icon: StatusIcon, color, line } = statusConfig[stage.status];
          const BaseIcon = stageIcons[stage.name] || Circle;
          const isLastStage = index === stages.length - 1;

          const renderIcon = () => {
            switch(stage.status) {
                case "In Progress":
                    return <Loader className={cn("h-8 w-8 transition-transform group-hover:scale-110", color)} />;
                case "Completed":
                    return <CheckCircle className={cn("h-8 w-8 transition-transform group-hover:scale-110", color)} />;
                case "Pending":
                    return <BaseIcon className={cn("h-8 w-8 transition-transform group-hover:scale-110", color)} />;
                default:
                    return <Circle className={cn("h-8 w-8 transition-transform group-hover:scale-110", color)} />;
            }
          };

          return (
            <motion.div key={stage.id} className="flex items-center w-full" variants={itemVariants}>
              <div className="flex flex-col items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={() => onStageClick(stage)} className="flex flex-col items-center gap-2 group">
                      {renderIcon()}
                      <span className="text-xs text-center text-muted-foreground group-hover:text-foreground w-20 truncate">
                        {stage.name}
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{stage.name} - <span className={color}>{stage.status}</span></p>
                  </TooltipContent>
                </Tooltip>
              </div>

              {!isLastStage && (
                <div className={cn("flex-1 h-1 transition-colors", line)} />
              )}
            </motion.div>
          );
        })}
      </motion.div>
    </TooltipProvider>
  );
}
