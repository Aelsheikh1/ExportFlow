
import { getHsCodes } from "@/lib/data";
import { HsCodesTable } from "@/components/hs-codes-table";

export default async function HsCodesPage() {
    const hsCodes = await getHsCodes();
    return <HsCodesTable initialHsCodes={hsCodes} />;
}
