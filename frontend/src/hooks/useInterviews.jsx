import React from 'react';

const InterviewsContext = React.createContext();

export function InterviewsProvider({ children }) {
  const [activeInterview, setActiveInterview] = React.useState(null);

  const value = {
    activeInterview,
    setActiveInterview
  };

  return (
    <InterviewsContext.Provider value={value}>
      {children}
    </InterviewsContext.Provider>
  );
}

export function useInterviews() {
  const context = React.useContext(InterviewsContext);
  if (!context) {
    throw new Error('useInterviews must be used within an InterviewsProvider');
  }
  return context;
}