import { useLocation, useNavigate } from 'react-router-dom';
import { LostContact } from '@/components/sonar/LostContact';
import { LitButton } from '@/components/sonar/ConsoleParts';

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <LostContact code="404 · NOTHING AT THIS BEARING" message={`There's no screen at ${location.pathname}.`}>
      <LitButton color="green" width={220} height={64} className="text-xl" onClick={() => navigate('/')}>SURFACE</LitButton>
    </LostContact>
  );
};

export default NotFound;
