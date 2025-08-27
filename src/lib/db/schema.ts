
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';
import type { InferSelectModel } from 'drizzle-orm';

// Auth Schema
export const users = sqliteTable('users', {
    id: text('id').primaryKey(),
    username: text('username').notNull().unique(),
    displayName: text('display_name').notNull(),
    email: text('email').unique(),
    hashedPassword: text('hashed_password').notNull(),
    role: text('role', { enum: ['admin', 'officer'] }).notNull().default('officer'),
});

export const sessions = sqliteTable('sessions', {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
});


// App Schema
export const settings = sqliteTable('settings', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').unique().notNull(),
    value: text('value', { mode: 'json' }).$type<any>()
});

export const leads = sqliteTable('leads', {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    contactPerson: text('contact_person').notNull(),
    email: text('email').notNull(),
    country: text('country').notNull(),
    source: text('source'),
    identificationType: text('identification_type', { enum: ['VAT', 'Registration No.'] }),
    identificationValue: text('identification_value'),
});

export const quotations = sqliteTable('quotations', {
    id: text('id').primaryKey(),
    quotationCode: text('quotation_code').notNull().unique(),
    leadId: text('lead_id').notNull().references(() => leads.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['Draft', 'Sent', 'Confirmed', 'Converted', 'Cancelled', 'Completed'] }).notNull().default('Draft'),
    lastUpdated: text('last_updated').notNull(),
    cancellationReason: text('cancellation_reason'),
    data: text('data', { mode: 'json' }).$type<any>().notNull(),
});

export const clients = sqliteTable('clients', {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    aka: text('aka'),
    contactPerson: text('contact_person').notNull(),
    email: text('email').notNull(),
    country: text('country').notNull(),
    identificationType: text('identification_type', { enum: ['VAT', 'Registration No.'] }),
    identificationValue: text('identification_value'),
});

export const clientDocuments = sqliteTable('client_documents', {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    uploadedAt: text('uploaded_at').notNull(),
    url: text('url').notNull(),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'cascade' })
});

export const exportOrders = sqliteTable('export_orders', {
    id: text('id').primaryKey(),
    orderCode: text('order_code').notNull(),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'restrict' }),
    company: text('company', { enum: ['Makka', 'MIG', 'Fibcoglobal'] }).notNull(),
    status: text('status', { enum: ['Draft', 'Quoted', 'Confirmed', 'PI Generated', 'Payment Received', 'SO Generated', 'Legal Review', 'Goods Prep', 'Ready for Shipping', 'In Transit', 'Shipping', 'Completed', 'Archived'] }).notNull(),
    lastUpdated: text('last_updated').notNull(),
    version: integer('version').notNull(),
    destinationCountry: text('destination_country').notNull(),
    goodsType: text('goods_type').notNull(),
    archiveReason: text('archive_reason'),
    quotationId: text('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
    data: text('data', { mode: 'json' }).$type<any>().notNull(), // Storing complex data as JSON
});

export const sharableQuotations = sqliteTable('sharable_quotations', {
    id: text('id').primaryKey(), // The unique, secure token
    orderId: text('order_id').notNull().unique().references(() => exportOrders.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const generatedDocuments = sqliteTable('generated_documents', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: text('order_id').references(() => exportOrders.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    docType: text('doc_type').notNull(),
    content: text('content').notNull(),
    versionType: text('version_type', { enum: ['Draft', 'Final'] }).notNull(),
});

export const uploadedDocuments = sqliteTable('uploaded_documents', {
    id: text('id').primaryKey(),
    orderId: text('order_id').references(() => exportOrders.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull(),
    uploadedAt: text('uploaded_at').notNull(),
    url: text('url').notNull(),
});

export const hsCodes = sqliteTable('hs_codes', {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    englishDescription: text('english_description').notNull(),
    arabicDescription: text('arabic_description').notNull(),
    erpCode: text('erp_code'),
});

export const paymentLetters = sqliteTable('payment_letters', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    letterNumber: text('letter_number').notNull().unique(),
    orderId: text('order_id').references(() => exportOrders.id, { onDelete: 'set null' }),
    company: text('company', { enum: ['Makka', 'MIG', 'Fibcoglobal'] }).notNull(),
    letterDate: text('letter_date').notNull(),
    requester: text('requester').notNull(),
    remarks: text('remarks'),
});

export const paymentBeneficiaries = sqliteTable('payment_beneficiaries', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    paymentLetterId: integer('payment_letter_id').notNull().references(() => paymentLetters.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    amount: real('amount').notNull(),
    currency: text('currency', { enum: ['USD', 'EUR', 'EGP'] }).notNull(),
    purpose: text('purpose').notNull(),
    dueDate: text('due_date').notNull(),
    paymentMethod: text('payment_method').notNull(),
});


// --- Relationships ---

export const userRelations = relations(users, ({ many }) => ({
    sessions: many(sessions),
}));

export const sessionRelations = relations(sessions, ({ one }) => ({
    user: one(users, {
        fields: [sessions.userId],
        references: [users.id],
    }),
}));

export const leadRelations = relations(leads, ({ many }) => ({
    quotations: many(quotations),
}));

export const quotationRelations = relations(quotations, ({ one }) => ({
    lead: one(leads, {
        fields: [quotations.leadId],
        references: [leads.id],
    }),
}));

export const clientRelations = relations(clients, ({ many }) => ({
    exportOrders: many(exportOrders),
    documents: many(clientDocuments),
}));

export const exportOrderRelations = relations(exportOrders, ({ one, many }) => ({
    client: one(clients, {
        fields: [exportOrders.clientId],
        references: [clients.id],
    }),
    generatedDocuments: many(generatedDocuments),
    uploadedDocuments: many(uploadedDocuments),
    paymentLetters: many(paymentLetters),
    sharableLink: one(sharableQuotations, {
        fields: [exportOrders.id],
        references: [sharableQuotations.orderId],
    }),
    // The explicit 'quotation' relation is removed to prevent circular dependency errors.
    // The link is maintained via the 'quotationId' foreign key.
}));

export const sharableQuotationRelations = relations(sharableQuotations, ({ one }) => ({
    order: one(exportOrders, {
        fields: [sharableQuotations.orderId],
        references: [exportOrders.id],
    })
}));

export const clientDocumentRelations = relations(clientDocuments, ({ one }) => ({
    client: one(clients, {
        fields: [clientDocuments.clientId],
        references: [clients.id],
    }),
}));

export const generatedDocumentRelations = relations(generatedDocuments, ({ one }) => ({
    order: one(exportOrders, {
        fields: [generatedDocuments.orderId],
        references: [exportOrders.id],
    }),
}));

export const uploadedDocumentRelations = relations(uploadedDocuments, ({ one }) => ({
    order: one(exportOrders, {
        fields: [uploadedDocuments.orderId],
        references: [exportOrders.id],
    }),
}));

export const paymentLetterRelations = relations(paymentLetters, ({ one, many }) => ({
    order: one(exportOrders, {
        fields: [paymentLetters.orderId],
        references: [exportOrders.id],
    }),
    beneficiaries: many(paymentBeneficiaries),
}));

export const paymentBeneficiaryRelations = relations(paymentBeneficiaries, ({ one }) => ({
    paymentLetter: one(paymentLetters, {
        fields: [paymentBeneficiaries.paymentLetterId],
        references: [paymentLetters.id],
    }),
}));


// Inferred types
export type User = InferSelectModel<typeof users>;
export type Lead = InferSelectModel<typeof leads>;
export type Quotation = InferSelectModel<typeof quotations>;
export type Client = InferSelectModel<typeof clients>;
export type ClientDocument = InferSelectModel<typeof clientDocuments>;
export type ExportOrder = InferSelectModel<typeof exportOrders>;
export type GeneratedDocument = InferSelectModel<typeof generatedDocuments>;
export type UploadedDocument = InferSelectModel<typeof uploadedDocuments>;
export type HsCode = InferSelectModel<typeof hsCodes>;
export type PaymentLetter = InferSelectModel<typeof paymentLetters>;
export type PaymentBeneficiary = InferSelectModel<typeof paymentBeneficiaries>;
export type SharableQuotation = InferSelectModel<typeof sharableQuotations>;
