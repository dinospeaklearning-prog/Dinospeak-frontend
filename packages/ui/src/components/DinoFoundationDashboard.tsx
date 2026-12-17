import React, { useEffect } from 'react';
import { useLanguage } from '../theme/LanguageContext';
import { useStudentAuth } from '../theme/StudentAuthContext';
import { DinoCard } from './DinoCard';
import { DinoPublicLoginCard } from './DinoPublicLoginCard';
import { DinoScreenContainer } from './DinoScreenContainer';
import { DinoStudentDashboardView } from './DinoStudentDashboardView';
import { DinoBody } from './DinoText';

export interface DinoFoundationDashboardProps {
  platformLabel: string;
  introHeading: string;
  introDescription: string;
  apiUrl: string;
  onNavigateRegister?: () => void;
  onNavigateAdmin?: () => void;
  onNavigateNotes?: () => void;
  onNavigateLearn?: () => void;
  onNavigateTutor?: () => void;
  onNavigateSpeak?: () => void;
  onNavigateListen?: () => void;
  onNavigateGames?: () => void;
  onNavigateRewards?: () => void;
}

export function DinoFoundationDashboard({
  apiUrl,
  onNavigateRegister,
  onNavigateNotes,
  onNavigateLearn,
  onNavigateTutor,
  onNavigateSpeak,
  onNavigateListen,
  onNavigateGames,
  onNavigateRewards,
}: DinoFoundationDashboardProps) {
  const { t } = useLanguage();
  const { student, sessionToken, hydrated, refreshProfile } = useStudentAuth();

  useEffect(() => {
    if (hydrated && sessionToken) {
      void refreshProfile(apiUrl);
    }
  }, [apiUrl, hydrated, sessionToken, refreshProfile]);

  if (!hydrated) {
    return (
      <DinoScreenContainer maxWidth={720}>
        <DinoCard tone="green" softBackground>
          <DinoBody>{t('Loading DinoSpeak...', 'DinoSpeak ஏற்றப்படுகிறது...')}</DinoBody>
        </DinoCard>
      </DinoScreenContainer>
    );
  }

  // PUBLIC ENTRY SCREEN 1: Direct Reference Login Page
  if (!student) {
    return (
      <DinoPublicLoginCard
        apiUrl={apiUrl}
        onNavigateRegister={onNavigateRegister}
      />
    );
  }

  // STEP 2 RESPONSIVE AUTHENTICATED STUDENT DASHBOARD
  return (
    <DinoStudentDashboardView
      apiUrl={apiUrl}
      student={student}
      onNavigateLearn={onNavigateLearn}
      onNavigateTutor={onNavigateTutor ?? onNavigateSpeak}
      onNavigateSpeak={onNavigateSpeak}
      onNavigateListen={onNavigateListen ?? onNavigateSpeak}
      onNavigateGames={onNavigateGames}
      onNavigateRewards={onNavigateRewards ?? onNavigateGames}
      onNavigateNotes={onNavigateNotes}
    />
  );
}
