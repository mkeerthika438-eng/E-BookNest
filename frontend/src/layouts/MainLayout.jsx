import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import PageTurnTransition from '../components/PageTurnTransition';
import AIChatbot from '../components/AIChatbot';

export default function MainLayout() {
  return (
    <>
      <Navbar />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <PageTurnTransition>
          <Outlet />
        </PageTurnTransition>
      </main>
      <Footer />
      <AIChatbot />
    </>
  );
}
