
'use client';
import type { PaymentLetterWithDetails, CompanyProfile } from '@/lib/types';
import { MakkaLogo } from '../icons/MakkaLogo';
import { MigLogo } from '../icons/MigLogo';
import { FibcoLogo } from '../icons/FibcoLogo';
import { format } from 'date-fns';

interface PrintPaymentLetterProps {
    letter: PaymentLetterWithDetails & { companyProfile?: CompanyProfile }
}

export function PrintPaymentLetter({ letter }: PrintPaymentLetterProps) {
  const totalByCurrency = letter.beneficiaries.reduce((acc, curr) => {
    acc[curr.currency] = (acc[curr.currency] || 0) + curr.amount;
    return acc;
  }, {} as Record<string, number>);

  const companyProfile = (letter as any).companyProfile;

  const LogoComponent = () => {
    if (companyProfile?.logoUrl) {
      return <img src={companyProfile.logoUrl} alt={`${companyProfile.name} Logo`} className="h-16" />;
    }
    if (letter.company === 'Makka') return <MakkaLogo className="h-16" />;
    if (letter.company === 'MIG') return <MigLogo className="h-16" />;
    if (letter.company === 'Fibcoglobal') return <FibcoLogo className="h-16" />;
    return null;
  };
  
  return (
    <div className="p-10 font-sans text-sm text-gray-800 bg-white">
      <header className="flex justify-between items-start pb-4 border-b-2 border-gray-400">
        <div className="flex items-center gap-4">
          <LogoComponent />
          {companyProfile && (
            <div className="border-l-2 pl-4 ml-4 border-gray-300">
                <p className="font-bold text-gray-600">{companyProfile.name}</p>
                <p className="text-xs text-gray-500 whitespace-pre-line">{companyProfile.address}</p>
            </div>
          )}
        </div>
        <div className="text-right">
          <h1 className="text-3xl font-bold text-gray-800">PAYMENT REQUEST</h1>
          <p className="text-gray-500 mt-1">
            Letter No: <span className="font-mono font-semibold text-gray-700">{letter.letterNumber}</span>
          </p>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-2 gap-8">
        <div className="bg-gray-50 p-4 rounded-lg border">
          <h2 className="text-xs font-bold uppercase text-gray-500 mb-2 border-b pb-1">Request Details</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b">
                <td className="pr-4 py-2 text-gray-600 font-semibold">Request Date:</td>
                <td className="py-2">{format(new Date(letter.letterDate), 'MMMM dd, yyyy')}</td>
              </tr>
              <tr className="border-b">
                <td className="pr-4 py-2 text-gray-600 font-semibold">Requester:</td>
                <td className="py-2">{letter.requester}</td>
              </tr>
              {letter.order?.orderCode && (
                <tr>
                    <td className="pr-4 py-2 text-gray-600 font-semibold">Order No:</td>
                    <td className="py-2 font-mono">{letter.order.orderCode}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="text-right bg-blue-50 p-4 rounded-lg border border-blue-200">
             <h2 className="text-xs font-bold uppercase text-gray-500 mb-2 border-b pb-1">Total Amount</h2>
             {Object.entries(totalByCurrency).map(([currency, total]) => (
                <p key={currency} className="text-2xl font-bold text-blue-800">
                    {total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    <span className="text-base font-medium text-blue-600 ml-2">{currency}</span>
                </p>
            ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-bold text-gray-700 mb-2 border-b-2 pb-1">Beneficiary Payment Details</h2>
        <table className="w-full border-collapse">
          <thead className="bg-gray-100 text-gray-600">
            <tr>
              <th className="p-3 text-left font-semibold border-b-2">Beneficiary</th>
              <th className="p-3 text-left font-semibold border-b-2">Purpose</th>
              <th className="p-3 text-right font-semibold border-b-2">Amount</th>
              <th className="p-3 text-center font-semibold border-b-2">Due Date</th>
              <th className="p-3 text-left font-semibold border-b-2">Payment Method</th>
            </tr>
          </thead>
          <tbody>
            {letter.beneficiaries.map((b, index) => (
              <tr key={index} className="border-b hover:bg-gray-50">
                <td className="p-3 font-medium">{b.name}</td>
                <td className="p-3">{b.purpose}</td>
                <td className="p-3 text-right font-mono">
                  {b.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {b.currency}
                </td>
                <td className="p-3 text-center">{format(new Date(b.dueDate), 'yyyy-MM-dd')}</td>
                <td className="p-3">{b.paymentMethod}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
        
      {letter.remarks && (
        <section className="mt-8">
            <h2 className="text-base font-bold text-gray-700 mb-2">Remarks</h2>
            <div className="p-4 bg-yellow-50 text-yellow-800 rounded border border-yellow-200">
                <p className="whitespace-pre-wrap">{letter.remarks}</p>
            </div>
        </section>
      )}

      <footer className="mt-20 pt-8 border-t-2 border-gray-400 grid grid-cols-3 gap-8 text-center text-xs text-gray-500">
        <div>
          <div className="border-b-2 w-full mb-2 mt-12"></div>
          <p>Prepared by</p>
        </div>
        <div>
          <div className="border-b-2 w-full mb-2 mt-12"></div>
          <p>Reviewed by</p>
        </div>
        <div>
          <div className="border-b-2 w-full mb-2 mt-12"></div>
          <p>Approved by</p>
        </div>
      </footer>
    </div>
  );
}
