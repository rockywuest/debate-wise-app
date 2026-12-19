
import React from 'react';
import type { User } from '@supabase/supabase-js';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { MessageSquare, LogOut, User as UserIcon, Globe, Menu } from 'lucide-react';
import { getNavItems } from './NavigationItems';
import { useUserRole } from '@/hooks/useUserRole';

interface MobileNavigationProps {
  user: User | null;
  signOut: () => Promise<void> | void;
  language: 'de' | 'en';
  toggleLanguage: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const MobileNavigation = ({ 
  user, 
  signOut, 
  language, 
  toggleLanguage, 
  isOpen, 
  setIsOpen 
}: MobileNavigationProps) => {
  const location = useLocation();
  const { isAdmin } = useUserRole();
  const isGerman = language === 'de';
  const navItems = getNavItems(isAdmin(), isGerman ? 'de' : 'en');
  
  const isActive = (path: string) => location.pathname === path;
  const closeSheet = () => setIsOpen(false);

  return (
    <div className="md:hidden">
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="default"
            className="text-white hover:text-white hover:bg-fw-border/50"
            aria-label={isGerman ? 'Menü öffnen' : 'Open menu'}
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-80 bg-fw-panel border-fw-border">
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center space-x-3">
                <MessageSquare className="h-6 w-6 text-fw-accent" />
                <SheetTitle className="font-bold text-white text-xl">DebateWise</SheetTitle>
                <SheetDescription className="sr-only">{isGerman ? 'Hauptnavigation' : 'Main navigation'}</SheetDescription>
              </div>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={toggleLanguage}
                className="gap-2 text-white"
              >
                <Globe className="h-4 w-4" />
                {language.toUpperCase()}
              </Button>
            </div>

            {user && (
              <div className="bg-fw-bg rounded-lg p-4 mb-8 border border-fw-border">
                <div className="flex items-center gap-3">
                  <UserIcon className="h-6 w-6 text-white" />
                  <span className="font-semibold text-white text-lg">
                    {user.user_metadata?.username || 'User'}
                  </span>
                </div>
              </div>
            )}

            <div className="flex-1 space-y-3">
              {user ? (
                <>
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Button
                        key={item.path}
                        asChild
                        variant={isActive(item.path) ? 'default' : 'ghost'}
                        className={`w-full justify-start gap-4 h-14 text-lg font-semibold ${
                          isActive(item.path)
                            ? 'bg-fw-accent text-white'
                            : 'text-white hover:bg-fw-border/50 hover:text-white'
                        }`}
                      >
                        <Link to={item.path} onClick={closeSheet} aria-current={isActive(item.path) ? 'page' : undefined}>
                          <Icon className="h-6 w-6" aria-hidden="true" />
                          {item.label}
                        </Link>
                      </Button>
                    );
                  })}
                  
                  <div className="pt-6 border-t border-fw-border">
                    <Button 
                      variant="ghost" 
                      onClick={() => {
                        signOut();
                        closeSheet();
                      }}
                      className="w-full justify-start gap-4 h-14 text-lg font-semibold text-white hover:bg-fw-border/50"
                    >
                      <LogOut className="h-6 w-6" />
                      {isGerman ? 'Abmelden' : 'Sign Out'}
                    </Button>
                  </div>
                </>
              ) : (
                <Button className="w-full h-14 text-lg font-semibold" asChild>
                  <Link to="/auth" onClick={closeSheet}>
                    {isGerman ? 'Anmelden' : 'Sign In'}
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};
