
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Target } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useLocalizedText, useTranslation } from '@/utils/i18n';

type SteelManVerdict = {
  isFair: boolean;
  explanation: string;
};

const isSteelManVerdict = (value: unknown): value is SteelManVerdict =>
  typeof value === 'object' &&
  value !== null &&
  'isFair' in value &&
  typeof value.isFair === 'boolean' &&
  'explanation' in value &&
  typeof value.explanation === 'string';

interface SteelManDialogProps {
  originalArgument: string;
  onSuccess?: () => void;
}

export const SteelManDialog = ({ originalArgument, onSuccess }: SteelManDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [reformulation, setReformulation] = useState('');
  const [verdict, setVerdict] = useState<SteelManVerdict | null>(null);
  const [requestFailed, setRequestFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const text = useLocalizedText();
  const { language } = useTranslation();

  const handleSubmit = async () => {
    if (!reformulation.trim()) return;

    setLoading(true);
    setRequestFailed(false);
    try {
      const { data, error } = await supabase.functions.invoke('validate-steelman', {
        body: {
          originalArgument,
          userReformulation: reformulation.trim(),
          language
        }
      });

      if (error) throw error;
      if (!isSteelManVerdict(data)) throw new Error('Unexpected validate-steelman response');

      setVerdict(data);
      if (data.isFair) {
        onSuccess?.();
      }
    } catch (error: unknown) {
      setRequestFailed(true);
      if (import.meta.env.DEV) {
        console.error('Error validating steel-man:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  const resetDialog = () => {
    setReformulation('');
    setVerdict(null);
    setRequestFailed(false);
    setIsOpen(false);
  };

  const isPositiveValidation = verdict?.isFair === true;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Target className="h-4 w-4" />
          {text('Fairly represent counterargument', 'Gegenargument fair darstellen')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>{text('Steel-Manning: Fair representation of the counterargument', 'Steel-Manning: Faire Darstellung des Gegenarguments')}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <Card className="border-gray-200 bg-gray-50">
            <CardContent className="p-4">
              <Label className="text-sm font-medium text-gray-700 mb-2 block">
                {text('Original argument:', 'Originalargument:')}
              </Label>
              <p className="text-sm italic text-gray-600">"{originalArgument}"</p>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <Label htmlFor="reformulation">
              {text(
                'To confirm that you understand the opposing position, reformulate the argument you want to refute in the strongest and fairest possible way:',
                'Um sicherzustellen, dass du die Gegenposition verstehst, formuliere das Argument, das du widerlegst, bitte in der stärksten und fairsten Weise neu:'
              )}
            </Label>
            <Textarea
              id="reformulation"
              value={reformulation}
              onChange={(e) => setReformulation(e.target.value)}
              placeholder={text('Write your fair and strong interpretation of the argument here...', 'Schreibe hier deine faire und starke Interpretation des Arguments...')}
              rows={4}
              className="w-full"
            />
          </div>

          {requestFailed && (
            <p className="text-sm text-destructive" role="alert">
              {text('The evaluation failed. Please try again later.', 'Die Bewertung ist fehlgeschlagen. Bitte versuchen Sie es später erneut.')}
            </p>
          )}

          {verdict && (
            <Card className={`${isPositiveValidation ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-2">
                  {isPositiveValidation ? (
                    <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <Badge 
                      variant="outline" 
                      className={`mb-2 ${isPositiveValidation ? 'border-green-300 text-green-700' : 'border-red-300 text-red-700'}`}
                    >
                      {text('AI evaluation', 'KI-Bewertung')}
                    </Badge>
                    <p className="text-sm" aria-live="polite">{verdict.explanation}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={resetDialog}>
              {text('Close', 'Schließen')}
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={!reformulation.trim() || loading}
            >
              {loading ? text('Evaluating...', 'Prüfe...') : text('Get evaluation', 'Bewerten lassen')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
