import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import EmptyState from '../components/ui/EmptyState';

/** Shown for unknown routes instead of silently redirecting. */
const NotFound = () => {
    const { isAuthenticated } = useAuth();
    const home = isAuthenticated ? '/dashboard' : '/login';

    return (
        <main className="min-h-screen flex items-center justify-center bg-background-main p-6">
            <div className="card max-w-md w-full">
                <EmptyState
                    icon={Compass}
                    title="Page not found"
                    description="The page you're looking for doesn't exist or has moved."
                    action={
                        <Link to={home} className="btn-primary">
                            {isAuthenticated ? 'Back to dashboard' : 'Go to sign in'}
                        </Link>
                    }
                />
            </div>
        </main>
    );
};

export default NotFound;
