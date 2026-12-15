import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ProfessionalIDE } from '../../components/practice/ProfessionalIDE';

export const PracticeLabPage: React.FC = () => {
  const navigate = useNavigate();

  return <ProfessionalIDE onBack={() => navigate('/dashboard')} />;
};

export default PracticeLabPage;
