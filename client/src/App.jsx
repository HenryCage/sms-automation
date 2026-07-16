import { useState, useEffect } from 'react';
import { 
  PhoneIcon, 
  ChatBubbleBottomCenterTextIcon,
  CheckCircleIcon,
  XCircleIcon,
  UsersIcon,
  ClockIcon,
  PaperAirplaneIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';

function App() {
  // Stats state
  const [stats, setStats] = useState({ contacts: 0, queued: 0, sent: 0, failed: 0 });
  const [contacts, setContacts] = useState([]);
  const [automations, setAutomations] = useState([]);

  // Form states - New Automation
  const [activeTab, setActiveTab] = useState('sms'); // 'sms' or 'call'
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [to, setTo] = useState('all');

  // Form states - Add Contact
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactTags, setContactTags] = useState('');

  // Status/Loading states
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [contactStatus, setContactStatus] = useState(null);

  // Fetch all initial data
  const fetchData = async () => {
    try {
      const [statsRes, contactsRes, automationsRes] = await Promise.all([
        fetch('http://localhost:3020/api/stats'),
        fetch('http://localhost:3020/api/contacts'),
        fetch('http://localhost:3020/api/automations')
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (contactsRes.ok) setContacts(await contactsRes.json());
      if (automationsRes.ok) setAutomations(await automationsRes.json());
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    }
  };

  // Poll database updates every 5 seconds for status shifts (e.g. pending -> sent)
  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      fetchData();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Add Contact Form Submit
  const handleAddContact = async (e) => {
    e.preventDefault();
    setContactStatus(null);

    // Validate phone number format (must have + country code)
    if (!contactPhone.startsWith('+')) {
        setContactStatus({ type: 'error', message: 'Phone number must start with country code (e.g., +234)' });
        return;
    }

    try {
      const response = await fetch('http://localhost:3020/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          phone: contactPhone,
          tags: contactTags
        })
      });

      const data = await response.json();
      if (data.success) {
        setContactStatus({ type: 'success', message: 'Contact added successfully!' });
        setContactName('');
        setContactPhone('');
        setContactTags('');
        fetchData();
      } else {
        setContactStatus({ type: 'error', message: data.error || 'Failed to add contact' });
      }
    } catch (err) {
      setContactStatus({ type: 'error', message: 'Error connecting to backend server' });
    }
  };

  // Schedule Automation Form Submit
  const handleScheduleAutomation = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    try {
      const response = await fetch('http://localhost:3020/api/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          type: activeTab,
          message,
          scheduledTime: scheduledTime || null,
          sendTo: to
        })
      });

      const data = await response.json();
      if (data.success) {
        setStatus({ 
          type: 'success', 
          message: scheduledTime 
            ? `Automation scheduled successfully for ${new Date(scheduledTime).toLocaleString()}!`
            : `Automation executed and processed instantly!`
        });
        setName('');
        setMessage('');
        setScheduledTime('');
        setTo('all');
        fetchData();
      } else {
        setStatus({ type: 'error', message: data.error || 'Failed to schedule automation' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Error scheduling automation. Is backend running?' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6 md:p-12 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              autoNotify
            </h1>
            <p className="text-sm text-slate-500 font-medium">Automated calls & SMS broadcast panel</p>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Contacts</span>
            <span className="text-3xl font-black text-slate-900 mt-2">{stats.contacts}</span>
          </div>
          <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Queued</span>
            <span className="text-3xl font-black text-slate-900 mt-2">{stats.queued}</span>
          </div>
          <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sent</span>
            <span className="text-3xl font-black text-slate-900 mt-2">{stats.sent}</span>
          </div>
          <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Failed</span>
            <span className="text-3xl font-black text-slate-900 mt-2">{stats.failed}</span>
          </div>
        </div>

        {/* Workspace Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Column Left: Create Automation */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden p-6 md:p-8 space-y-6">
              <h2 className="text-xl font-extrabold text-slate-900">New automation</h2>
              
              {/* SMS / Call Tab Select */}
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/50">
                <button
                  type="button"
                  onClick={() => { setActiveTab('sms'); setStatus(null); }}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'sms' 
                      ? 'bg-white text-slate-900 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <ChatBubbleBottomCenterTextIcon className="w-4 h-4" />
                  SMS
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('call'); setStatus(null); }}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'call' 
                      ? 'bg-white text-slate-900 shadow-sm' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <PhoneIcon className="w-4 h-4" />
                  CALL
                </button>
              </div>

              {status && (
                <div className={`p-4 rounded-xl border flex items-start gap-2.5 text-sm font-medium ${
                  status.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  {status.type === 'success' ? <CheckCircleIcon className="w-5 h-5 flex-shrink-0" /> : <XCircleIcon className="w-5 h-5 flex-shrink-0" />}
                  <p>{status.message}</p>
                </div>
              )}

              {/* Form details */}
              <form onSubmit={handleScheduleAutomation} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="name" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Automation Name</label>
                  <input
                    type="text"
                    id="name"
                    placeholder="Payment reminder"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="message" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Message Content</label>
                  <textarea
                    id="message"
                    rows="4"
                    placeholder="Hi, this is a reminder from autoNotify."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all resize-none placeholder:text-slate-400"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="scheduledTime" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Schedule (Optional)</label>
                    <input
                      type="datetime-local"
                      id="scheduledTime"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all text-slate-700"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="sendTo" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Send To</label>
                    <select
                      id="sendTo"
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all bg-white text-slate-700"
                    >
                      <option value="all">All contacts</option>
                      {contacts.map(c => (
                        <option key={c.id} value={c.phone}>{c.name} ({c.phone})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 mt-4 py-3.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all active:scale-[0.99] disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <ClockIcon className="w-4 h-4" />
                      Schedule automation
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* History logs */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm p-6 md:p-8 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">Automation History</h3>
              {automations.length === 0 ? (
                <p className="text-sm text-slate-400">No scheduled or sent automations yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold">
                        <th className="py-2.5">Name</th>
                        <th className="py-2.5">Type</th>
                        <th className="py-2.5">Recipients</th>
                        <th className="py-2.5">Scheduled Time</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 font-medium text-slate-700">
                      {[...automations].reverse().map(auto => (
                        <tr key={auto.id} className="hover:bg-slate-50/50">
                          <td className="py-3 font-semibold text-slate-900">{auto.name}</td>
                          <td className="py-3 uppercase text-xs">{auto.type}</td>
                          <td className="py-3 text-slate-500">{auto.sendTo === 'all' ? 'All Contacts' : auto.sendTo}</td>
                          <td className="py-3 text-slate-500">{new Date(auto.scheduledTime).toLocaleString()}</td>
                          <td className="py-3">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wide ${
                              auto.status === 'sent' 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : auto.status === 'failed' 
                                ? 'bg-rose-100 text-rose-800' 
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {auto.status}
                            </span>
                            {auto.error && (
                              <p className="text-[10px] text-rose-500 mt-1 max-w-[150px] truncate" title={auto.error}>
                                {auto.error}
                              </p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Column Right: Contacts Management */}
          <div className="space-y-6">
            
            {/* Add Contact Card */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm p-6 space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900">Contacts</h2>
              
              {contactStatus && (
                <div className={`p-3.5 rounded-xl border flex items-start gap-2 text-xs font-semibold ${
                  contactStatus.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-rose-50 border-rose-100 text-rose-800'
                }`}>
                  {contactStatus.type === 'success' ? <CheckCircleIcon className="w-4 h-4 flex-shrink-0" /> : <XCircleIcon className="w-4 h-4 flex-shrink-0" />}
                  <p>{contactStatus.message}</p>
                </div>
              )}

              <form onSubmit={handleAddContact} className="space-y-3.5">
                <input
                  type="text"
                  placeholder="Name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all placeholder:text-slate-400"
                />
                
                <input
                  type="tel"
                  placeholder="+2348012345678"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all placeholder:text-slate-400 font-mono"
                />

                <input
                  type="text"
                  placeholder="tags, optional"
                  value={contactTags}
                  onChange={(e) => setContactTags(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition-all placeholder:text-slate-400"
                />

                <button
                  type="submit"
                  className="w-full py-3 bg-teal-800 text-white rounded-xl text-sm font-bold hover:bg-teal-700 transition-all active:scale-[0.99]"
                >
                  Add contact
                </button>
              </form>

              {/* Contacts List */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Contacts List</h3>
                {contacts.length === 0 ? (
                  <p className="text-sm text-slate-400 italic">No contacts yet.</p>
                ) : (
                  <div className="max-h-[300px] overflow-y-auto space-y-3 pr-1">
                    {contacts.map(contact => (
                      <div key={contact.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex flex-col gap-1 hover:border-slate-200 transition-all">
                        <div className="flex justify-between items-start">
                          <span className="font-bold text-slate-900 text-sm">{contact.name}</span>
                          {contact.tags && contact.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {contact.tags.map((tag, idx) => (
                                <span key={idx} className="bg-slate-200/70 text-slate-600 text-[9px] font-bold px-1.5 py-0.5 rounded">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 font-mono">{contact.phone}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;
