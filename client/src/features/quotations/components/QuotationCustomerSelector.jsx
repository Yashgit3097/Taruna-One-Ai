import React from 'react';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';

export function QuotationCustomerSelector({
  contacts = [],
  leads = [],
  contactId,
  leadId,
  customerNameSnapshot,
  customerEmailSnapshot,
  customerPhoneSnapshot,
  customerAddressSnapshot,
  onSelectContact,
  onSelectLead,
  onSnapshotChange,
  disabled = false,
}) {
  const handleContactChange = (nextContactId) => {
    const selected = contacts.find((c) => c.id === nextContactId);
    onSelectContact(nextContactId, selected || null);
  };

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Customer &amp; CRM Association
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Select an existing contact or lead. Customer details are snapshotted when saved.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          name="contactId"
          label="Contact (optional)"
          disabled={disabled}
          value={contactId}
          onChange={(e) => handleContactChange(e.target.value)}
        >
          <option value="">Select a contact...</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName} {c.companyName ? `(${c.companyName})` : ''}
            </option>
          ))}
        </Select>

        <Select
          name="leadId"
          label="Related lead (optional)"
          disabled={disabled}
          value={leadId}
          onChange={(e) => onSelectLead(e.target.value)}
        >
          <option value="">Select a lead...</option>
          {leads.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title} {l.companyName ? `(${l.companyName})` : ''}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          name="customerNameSnapshot"
          label="Customer name"
          placeholder="Rajesh Patel (ABC Manufacturing)"
          disabled={disabled}
          value={customerNameSnapshot}
          onChange={(e) => onSnapshotChange('customerNameSnapshot', e.target.value)}
        />
        <Input
          name="customerEmailSnapshot"
          type="email"
          label="Customer email"
          placeholder="customer@company.com"
          disabled={disabled}
          value={customerEmailSnapshot}
          onChange={(e) => onSnapshotChange('customerEmailSnapshot', e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          name="customerPhoneSnapshot"
          type="tel"
          label="Customer phone"
          placeholder="+91 98250 11223"
          disabled={disabled}
          value={customerPhoneSnapshot}
          onChange={(e) => onSnapshotChange('customerPhoneSnapshot', e.target.value)}
        />
        <Input
          name="customerAddressSnapshot"
          label="Billing address"
          placeholder="City, State, Country"
          disabled={disabled}
          value={customerAddressSnapshot}
          onChange={(e) => onSnapshotChange('customerAddressSnapshot', e.target.value)}
        />
      </div>
    </Card>
  );
}
