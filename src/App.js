import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// Main Application Component
export default function App() {
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [locationId, setLocationId] = useState('');
  const [currentFlowId, setCurrentFlowId] = useState('');
  const [flowData, setFlowData] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const totalSteps = 5;

  const steps = [
    { title: 'Initial Assessment', description: 'Determine the customer\'s objective.' },
    { title: 'Rebranding Checklist', description: 'Complete all the necessary rebranding tasks.' },
    { title: 'Payment Configuration', description: 'Update the payment methods for the space.' },
    { title: 'Communication Plan', description: 'Plan and send a communication to existing members.' },
    { title: 'Final Manual Check', description: 'Manually check for cross-space connections.' }
  ];

  // Firestore Initialization & Authentication
  useEffect(() => {
    const initializeFirebase = async () => {
      try {
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
        const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');

        if (Object.keys(firebaseConfig).length === 0) {
          setError('Firebase configuration not found.');
          return;
        }

        const app = initializeApp(firebaseConfig);
        const firestore = getFirestore(app);
        const firebaseAuth = getAuth(app);

        setDb(firestore);
        setAuth(firebaseAuth);

        const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

        if (initialAuthToken) {
          await signInWithCustomToken(firebaseAuth, initialAuthToken);
        } else {
          await signInAnonymously(firebaseAuth);
        }

        onAuthStateChanged(firebaseAuth, (user) => {
          if (user) {
            setUserId(user.uid);
          } else {
            setUserId(crypto.randomUUID());
          }
          setIsAuthReady(true);
        });
      } catch (e) {
        console.error('Error initializing Firebase:', e);
        setError('Failed to initialize the app. Please try again.');
      }
    };
    initializeFirebase();
  }, []);

  // Firestore data listener (onSnapshot)
  useEffect(() => {
    if (!db || !isAuthReady || !currentFlowId || !userId) return;

    const docPath = `artifacts/${__app_id}/users/${userId}/customer_flows/${currentFlowId}`;
    const flowDocRef = doc(db, docPath);

    const unsubscribe = onSnapshot(flowDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setFlowData(data);
      } else {
        const initialData = {
          section1: { separating: false, newAccount: false },
          section2: {
            generalInfo: false, legalTerms: false, privacyCookies: false,
            invoiceNumbering: false, portalURL: false, brandingColors: false,
            emailName: false, emailTemplates: false, welcomeMessages: false,
            advancedCustomization: false,
          },
          section3: { paymentGateway: false, nexudusInvoices: false },
          section4: {
            newPortalURL: false, whitelabelApp: false, loginDetails: false,
            reciprocityChanges: false, termsAgreement: false, pastInvoices: false,
          },
          section5: { manualCheck: false },
        };
        setDoc(flowDocRef, initialData).catch(e => console.error("Error creating document:", e));
        setFlowData(initialData);
      }
      setLoading(false);
    }, (e) => {
      console.error("Error listening to document:", e);
      setError('Failed to fetch data. Please refresh.');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [db, isAuthReady, currentFlowId, userId]);

  // Handle checkbox changes and save to Firestore
  const handleCheckboxChange = async (section, key, isSeparating = false) => {
    if (!db || !currentFlowId || !userId) return;

    try {
      const docPath = `artifacts/${__app_id}/users/${userId}/customer_flows/${currentFlowId}`;
      const flowDocRef = doc(db, docPath);

      const updatedData = {
        ...flowData,
        [section]: {
          ...flowData[section],
          [key]: !flowData[section][key],
        },
      };

      if (section === 'section1') {
        if (isSeparating) {
          updatedData.section1.newAccount = false;
        } else {
          updatedData.section1.separating = false;
        }
      }

      await setDoc(flowDocRef, updatedData, { merge: true });
    } catch (e) {
      console.error("Error updating document:", e);
      setError('Failed to save progress. Please try again.');
    }
  };

  const handleLoadFlow = async () => {
    if (!db || !userId || !locationId.trim()) {
      setError('Please enter a Location ID.');
      return;
    }
    setLoading(true);
    setError(null);
    setCurrentFlowId(locationId.trim());
    setCurrentStep(1);
  };

  const renderContent = () => {
    if (!flowData) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center text-gray-500">
          <svg className="w-10 h-10 animate-spin text-indigo-500 mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="font-medium">Loading flow data...</p>
        </div>
      );
    }

    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">1. Initial Assessment</h2>
            <p className="text-gray-600">Determine the customer's objective: are they separating a child space from a network, or opening a brand new account?</p>

            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flowData.section1.separating}
                    onChange={() => handleCheckboxChange('section1', 'separating', true)}
                    className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="font-semibold text-gray-800">Separating Spaces:</span>
                  <span className="text-sm text-gray-600">Current network and child are in agreement to separate. The user will lose access to network data, and the network owner will lose access to child data. <span className="text-red-500 font-medium">⚠️ Remind the customer to export all data in advance.</span></span>
                </label>
              </div>

              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flowData.section1.newAccount}
                    onChange={() => handleCheckboxChange('section1', 'newAccount')}
                    className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="font-semibold text-gray-800">Opening a New Account:</span>
                  <span className="text-sm text-gray-600">Adrian can transfer member info / payment tokens for Spreedly. <span className="text-green-600 font-medium">💡 Consider selling an implementation package.</span></span>
                </label>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">2. Rebranding Checklist</h2>
            <p className="text-gray-600">Complete all the necessary rebranding tasks for the space.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(flowData.section2).map(([key, checked]) => (
                <div key={key} className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleCheckboxChange('section2', key)}
                      className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-gray-800 flex-1">
                      {key === 'generalInfo' && <p>Update Name, Logo, Banner, etc. at: <a href="https://dashboard.nexudus.com/settings/0/0/0" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Settings</a></p>}
                      {key === 'legalTerms' && <p>Update Terms & Conditions: <a href="https://dashboard.nexudus.com/settings/0/2/0" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Terms</a></p>}
                      {key === 'privacyCookies' && <p>Update Privacy Policy and Cookies Policy on the same page.</p>}
                      {key === 'invoiceNumbering' && <p>Change invoice and credit note initials: <a href="https://dashboard.nexudus.com/settings/1/0/3" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Invoice Numbering</a></p>}
                      {key === 'portalURL' && <p>Change the default members portal address: <a href="https://dashboard.nexudus.com/settings/2/0/0" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Portal Address</a></p>}
                      {key === 'brandingColors' && <p>Edit primary and secondary colors.</p>}
                      {key === 'emailName' && <p>Change sender name and reply-to email: <a href="https://dashboard.nexudus.com/settings/5/2/0" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Email Settings</a></p>}
                      {key === 'emailTemplates' && <p>Review and edit email templates: <a href="https://dashboard.nexudus.com/settings/emailEditor/templates" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Email Editor</a></p>}
                      {key === 'welcomeMessages' && <p>Rebrand 'Welcome Message to Members' and 'Contacts'.</p>}
                      {key === 'advancedCustomization' && <p>Advanced customization guide: <a href="https://help.nexudus.com/v3/docs/advanced-customization-version-3-4-of-the-members-portal" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">Guide</a></p>}
                    </span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">3. Payment Gateway Configuration</h2>
            <p className="text-gray-600">Update the payment methods for the space.</p>
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flowData.section3.paymentGateway}
                    onChange={() => handleCheckboxChange('section3', 'paymentGateway')}
                    className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-gray-800">Change the payment gateway for accepting payments.</span>
                </label>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flowData.section3.nexudusInvoices}
                    onChange={() => handleCheckboxChange('section3', 'nexudusInvoices')}
                    className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-gray-800">Change the payment info for the Nexudus invoices.</span>
                </label>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">4. Member Communication Plan</h2>
            <p className="text-gray-600">Plan and send a communication to existing members including the following points.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(flowData.section4).map(([key, checked]) => (
                <div key={key} className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleCheckboxChange('section4', key)}
                      className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-gray-800 flex-1">
                      {key === 'newPortalURL' && <p>Include the new member portal URL.</p>}
                      {key === 'whitelabelApp' && <p>Add links to the new whitelabel app (if applicable).</p>}
                      {key === 'loginDetails' && <p>Confirm their user email and password will remain the same.</p>}
                      {key === 'reciprocityChanges' && <p>Communicate any changes to network reciprocity.</p>}
                      {key === 'termsAgreement' && <p>Inform them they will need to accept the new General Terms on their next login.</p>}
                      {key === 'pastInvoices' && <p>Remind members to download invoices from other locations before the separation.</p>}
                    </span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">5. Final Manual Check</h2>
            <p className="text-gray-600">This is the final, critical step. Manually check that all cross-space connections are disconnected.</p>
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={flowData.section5.manualCheck}
                  onChange={() => handleCheckboxChange('section5', 'manualCheck')}
                  className="form-checkbox h-5 w-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-800">Manually check for cross-space items (e.g., passes for Space A on plans in Space B) and disconnect them.</span>
              </label>
            </div>
            {flowData.section5.manualCheck && (
              <div className="mt-6 p-6 bg-green-100 border border-green-300 rounded-xl text-green-800">
                <h3 className="font-bold text-lg mb-2 flex items-center space-x-2">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"></path></svg>
                  <span>All Steps Completed!</span>
                </h3>
                <p>You've successfully completed the customer onboarding and separation flow. You can now finalize the process with the customer.</p>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-800">
      <div className="bg-white shadow-sm p-4 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <svg className="h-8 w-8 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <line x1="10" y1="9" x2="8" y2="9"></line>
            </svg>
            <h1 className="text-xl font-bold">Flow Tracker</h1>
          </div>
          <div className="text-sm text-gray-500 hidden md:block">
            Your User ID: <span className="font-mono">{userId}</span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="md:grid md:grid-cols-4 md:gap-8">
          <aside className="md:col-span-1 mb-6 md:mb-0">
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-24">
              <h3 className="font-bold text-lg mb-4">Steps</h3>
              <nav className="space-y-2">
                {steps.map((step, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentStep(index + 1)}
                    className={`w-full text-left py-2 px-3 rounded-lg transition-colors duration-200
                      ${currentStep === index + 1
                        ? 'bg-indigo-500 text-white shadow-md'
                        : 'text-gray-600 hover:bg-gray-100'}`
                    }
                  >
                    <span className={`font-semibold ${currentStep === index + 1 ? '' : 'text-gray-800'}`}>{index + 1}. {step.title}</span>
                  </button>
                ))}
              </nav>
              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="flex flex-col space-y-4">
                  <input
                    type="text"
                    placeholder="Enter Location ID"
                    value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}
                    className="w-full px-4 py-2 text-gray-700 bg-gray-50 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    onClick={handleLoadFlow}
                    disabled={loading || !isAuthReady || !locationId}
                    className="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-indigo-700 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:bg-gray-400"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        <span>Loading...</span>
                      </div>
                    ) : (
                      <span>Load Flow</span>
                    )}
                  </button>
                </div>
                {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
              </div>
            </div>
          </aside>

          <main className="md:col-span-3">
            <div className="bg-white rounded-xl shadow-lg p-6">
              {currentStep === 0 && (
                <div className="text-center py-20">
                  <h2 className="text-3xl font-bold text-gray-800 mb-4">Welcome to the Flow Tracker</h2>
                  <p className="text-gray-500">To get started, enter a **Location ID** in the sidebar to load or create a new customer flow.</p>
                </div>
              )}
              {currentStep > 0 && renderContent()}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
