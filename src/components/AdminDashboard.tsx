
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLocalizedText } from '@/utils/i18n';
import { PromoteUserForm } from './PromoteUserForm';
import { Settings, MessageSquare, BarChart3, Shield } from 'lucide-react';

export const AdminDashboard = () => {
  const text = useLocalizedText();

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <Shield className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold">
          {text('Admin Dashboard', 'Admin Dashboard')}
        </h1>
        <Badge variant="destructive" className="ml-auto">
          {text('Admin only', 'Nur Admin')}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* User Management */}
        <div className="md:col-span-2 lg:col-span-1">
          <PromoteUserForm />
        </div>

        {/* Platform Analytics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              {text('Platform analytics', 'Plattform-Statistiken')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {text('Monitor engagement metrics and platform performance.', 'Engagement-Metriken und Plattform-Performance überwachen.')}
            </p>
            <Button variant="outline" className="w-full mt-4" disabled>
              {text('Coming soon', 'Bald verfügbar')}
            </Button>
          </CardContent>
        </Card>

        {/* Debate Moderation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              {text('Debate moderation', 'Debatten moderieren')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {text('Review and moderate debates while ensuring quality standards.', 'Debatten überprüfen, moderieren und die Qualität sicherstellen.')}
            </p>
            <Button variant="outline" className="w-full mt-4" disabled>
              {text('Coming soon', 'Bald verfügbar')}
            </Button>
          </CardContent>
        </Card>

        {/* Platform Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              {text('Platform settings', 'Plattform-Einstellungen')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {text('General platform configuration and settings.', 'Allgemeine Plattform-Konfiguration und -Einstellungen.')}
            </p>
            <Button variant="outline" className="w-full mt-4" disabled>
              {text('Coming soon', 'Bald verfügbar')}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="text-lg">
            {text('Admin notes', 'Admin-Hinweise')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <p className="text-sm">
              {text(
                'Promote users: use the form above to grant admin rights. You can find user IDs in the Supabase Auth Users table.',
                'Benutzer befördern: verwenden Sie das Formular oben, um Admin-Rechte zu vergeben. Benutzer-IDs finden Sie in der Supabase Auth Users Tabelle.'
              )}
            </p>
          </div>
          <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
            <p className="text-sm">
              {text(
                'These features are only available to platform administrators. Access is protected by role-based controls.',
                'Diese Funktionen sind nur für Plattform-Administratoren verfügbar. Der Zugriff ist durch rollenbasierte Kontrollen geschützt.'
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
