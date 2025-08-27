
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from '../src/lib/db/schema';
import { CompanySettings } from '../src/lib/types';
import { hashPassword } from '../src/lib/auth/utils';
import { format, subDays, addDays } from 'date-fns';
import type { OrderItem } from '../src/lib/types';
import path from 'path';
import fs from 'fs';

const createTableStatements = [
    `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        email TEXT UNIQUE,
        hashed_password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'officer'
    );`,
    `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        contact_person TEXT NOT NULL,
        email TEXT NOT NULL,
        country TEXT NOT NULL,
        source TEXT,
        identification_type TEXT,
        identification_value TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS quotations (
        id TEXT PRIMARY KEY,
        quotation_code TEXT NOT NULL UNIQUE,
        lead_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Draft',
        last_updated TEXT NOT NULL,
        cancellation_reason TEXT,
        data TEXT NOT NULL,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        aka TEXT,
        contact_person TEXT NOT NULL,
        email TEXT NOT NULL,
        country TEXT NOT NULL,
        identification_type TEXT,
        identification_value TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS client_documents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        uploaded_at TEXT NOT NULL,
        url TEXT NOT NULL,
        client_id TEXT,
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS export_orders (
        id TEXT PRIMARY KEY,
        order_code TEXT NOT NULL,
        client_id TEXT,
        company TEXT NOT NULL,
        status TEXT NOT NULL,
        last_updated TEXT NOT NULL,
        version INTEGER NOT NULL,
        destination_country TEXT NOT NULL,
        goods_type TEXT NOT NULL,
        archive_reason TEXT,
        quotation_id TEXT,
        data TEXT NOT NULL,
        FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT,
        FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL
    );`,
    `CREATE TABLE IF NOT EXISTS generated_documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT,
        file_name TEXT NOT NULL,
        doc_type TEXT NOT NULL,
        content TEXT NOT NULL,
        version_type TEXT NOT NULL,
        FOREIGN KEY (order_id) REFERENCES export_orders(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS uploaded_documents (
        id TEXT PRIMARY KEY,
        order_id TEXT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        uploaded_at TEXT NOT NULL,
        url TEXT NOT NULL,
        FOREIGN KEY (order_id) REFERENCES export_orders(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS hs_codes (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        english_description TEXT NOT NULL,
        arabic_description TEXT NOT NULL,
        erp_code TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS payment_letters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        letter_number TEXT NOT NULL UNIQUE,
        order_id TEXT,
        company TEXT NOT NULL,
        letter_date TEXT NOT NULL,
        requester TEXT NOT NULL,
        remarks TEXT,
        FOREIGN KEY (order_id) REFERENCES export_orders(id) ON DELETE SET NULL
    );`,
    `CREATE TABLE IF NOT EXISTS payment_beneficiaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        payment_letter_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        amount REAL NOT NULL,
        currency TEXT NOT NULL,
        purpose TEXT NOT NULL,
        due_date TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        FOREIGN KEY (payment_letter_id) REFERENCES payment_letters(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS sharable_quotations (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (order_id) REFERENCES export_orders(id) ON DELETE CASCADE
    );`
];

async function main() {
    const dbPath = path.join(process.cwd(), '.data');
    fs.mkdirSync(dbPath, { recursive: true });
    const sqlite = new Database(path.join(dbPath, 'sqlite.db'));
    sqlite.pragma('journal_mode = WAL');
    sqlite.exec('PRAGMA foreign_keys = ON;');

    console.log("Running migrations...");
    sqlite.transaction(() => {
        for (const statement of createTableStatements) {
            try {
                sqlite.prepare(statement).run();
            } catch (e: any) {
                if (!e.message.includes('already exists')) {
                    console.error("Failed to execute statement:", statement);
                    throw e;
                }
            }
        }
    })();
    console.log("Migrations complete.");

    console.log("Seeding data...");
    const settingsStmt = sqlite.prepare('SELECT value FROM settings WHERE key = ?');
    const settingsRow = settingsStmt.get('company') as { value: string } | undefined;

    if (!settingsRow) {
        console.log("Seeding default company settings.");
        const defaultCompanySettings: CompanySettings = {
            companyProfiles: {
                Makka: { name: 'Makka', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@makka.com', website: 'www.makka.com', logoUrl: '' },
                MIG: { name: 'MIG', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@mig.com', website: 'www.mig.com', logoUrl: '' },
                Fibcoglobal: { name: 'Fibco Global', address: 'Dubai, UAE', phone: 'N/A', email: 'contact@fibco.com', website: 'www.fibco.com', logoUrl: '' },
            },
            defaultHeader: '',
            defaultFooter: '',
            bankAccounts: [],
            paymentTerms: ['CASH IN ADVANCE', 'CAD', 'LC AT SIGHT', '30 DAYS CREDIT', '60 DAYS CREDIT', '90 DAYS CREDIT', '120 DAYS CREDIT', '150 DAYS CREDIT', '180 DAYS CREDIT', 'DIRECT SALE', 'INSTALLMENTS', 'BEFORE SHIPPING', 'DEFFERED', 'FOC'],
            deliveryTerms: ['AIR EXPRESS', 'AIR FRIEGHT', 'CFR', 'CIF', 'CIP', 'CPT', 'DAP', 'DAT', 'DDP', 'DDU', 'EXW', 'FAS', 'FCA', 'FOB'],
            deliveryMethods: ['Sea', 'Air Express', 'Air Cargo', 'Inland'],
            currencies: ['USD', 'EUR', 'EGP'],
            uomOptions: ['MC', 'Roll', 'Kg', 'Kit', 'PC', 'Pallet'],
            expenseTypes: ['Insurance', 'Packaging', 'Freight', 'Customs Clearance', 'Documents & Legalization'],
            kpiSettings: {
                creationToQuotation: 1, quotationToConfirmation: 5, confirmationToPI: 1, piToPayment: 7, paymentToSO: 1,
                soToLegalSubmission: 2, legalSubmissionToCompletion: 5, legalCompletionToDocsSent: 1, soToOutOfProduction: 10,
                outOfProductionToPickupBooking: 1, pickupBookingToActualPickup: 2, actualPickupToArrivalAtPOL: 1,
                arrivalAtPOLToNafeza: 1, nafezaToOnBoard: 3, onBoardToETD: 1, etdToETA: 15, etaToDocsToBroker: 1,
                docsToBrokerToCertOpening: 1, certOpeningToInspection: 2, inspectionToCustomsCleared: 1,
                customsClearedToSettlementReceived: 2, settlementToForm13Received: 1, form13ReceivedToSentToAccounting: 1, totalCycleTime: 60,
            }
        };
        sqlite.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('company', JSON.stringify(defaultCompanySettings));
    }

    const userCount = sqlite.prepare('SELECT count(*) as count FROM users').get() as { count: number };
    if (userCount.count === 0) {
        console.log("Seeding default users...");
        const officerPassword = await hashPassword("password");
        sqlite.prepare('INSERT INTO users (id, username, display_name, email, hashed_password, role) VALUES (?, ?, ?, ?, ?, ?)').run("user_officer_01", "officer", "Export Officer", "officer@example.com", officerPassword, "officer");
        
        const adminPassword = await hashPassword("password");
        sqlite.prepare('INSERT INTO users (id, username, display_name, email, hashed_password, role) VALUES (?, ?, ?, ?, ?, ?)').run("user_admin_01", "admin", "System Administrator", "admin@example.com", adminPassword, "admin");
    }

    const seededClientsCount = sqlite.prepare(`SELECT count(*) as count FROM clients WHERE id LIKE 'seeded_client_%'`).get() as { count: number };
    if (seededClientsCount.count === 0) {
        console.log("Seeding clients and orders...");
        const clients = [
            { id: 'seeded_client_01', name: 'Global Imports Inc.', contactPerson: 'John Smith', email: 'john@globalimports.com', country: 'United States', identificationType: 'VAT', identificationValue: 'US123456789' },
            { id: 'seeded_client_02', name: 'EuroTrade GmbH', contactPerson: 'Hans Müller', email: 'hans@eurotrade.de', country: 'Germany', identificationType: 'VAT', identificationValue: 'DE987654321' },
            { id: 'seeded_client_03', name: 'Nippon Exports Co.', contactPerson: 'Yuki Tanaka', email: 'yuki@nipponexports.jp', country: 'Japan', identificationType: 'Registration No.', identificationValue: 'JP-REG-555' },
        ];
        const clientInsert = sqlite.prepare('INSERT INTO clients (id, name, contact_person, email, country, identification_type, identification_value) VALUES (?, ?, ?, ?, ?, ?, ?)');
        clients.forEach(c => clientInsert.run(c.id, c.name, c.contactPerson, c.email, c.country, c.identificationType, c.identificationValue));

        const statuses = ['Draft', 'Quoted', 'Confirmed', 'PI Generated', 'Payment Received', 'SO Generated', 'Shipping', 'Completed'];
        const goodsTypes = ['Electronics', 'Textiles', 'Automotive Parts'];
        const companies = ['Makka', 'MIG', 'Fibcoglobal'];
        const orderInsert = sqlite.prepare('INSERT INTO export_orders (id, order_code, client_id, company, status, last_updated, version, destination_country, goods_type, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

        const currentOrderCountResult = sqlite.prepare('SELECT count(*) as count FROM export_orders').get() as { count: number };
        let orderCounter = currentOrderCountResult.count;

        for (let i = 1; i <= 5; i++) {
            orderCounter++;
            const client = clients[i % clients.length];
            const statusIndex = i % statuses.length;
            const status = statuses[statusIndex];
            const creationDate = subDays(new Date(), 30 + (i * 3));
            const company = companies[i % companies.length];
            const goods = goodsTypes[i % goodsTypes.length];
            const items: OrderItem[] = [{ id: `item-${i}-1`, description: `${goods} - Model A`, quantity: 10 * i, unitPrice: 50 + i, totalPrice: (10*i) * (50+i), hsCode: '8517.12', uom: 'PC' }];
            const netTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);

            let data: any = {
                clientName: client.name, goodsType: goods, destinationCountry: client.country, exportType: 'EGY Origin',
                currency: 'USD', items: items, netTotal: netTotal.toFixed(2), orderCreationDate: format(creationDate, 'yyyy-MM-dd HH:mm:ss'),
            };

            orderInsert.run(`seeded_order_${i}`, `EXP${(orderCounter).toString().padStart(3, '0')}`, client.id, company, status, format(new Date(), 'yyyy-MM-dd'), 1, client.country, goods, JSON.stringify(data));
        }
    }
    console.log("Seeding complete.");
    sqlite.close();
    console.log("Database connection closed.");
}

main();
