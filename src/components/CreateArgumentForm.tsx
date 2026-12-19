
import React, { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useCreateArgument, type ArgumentTyp } from '@/hooks/useCreateArgument';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus } from 'lucide-react';
import { useLocalizedText } from '@/utils/i18n';

interface CreateArgumentFormProps {
  debateId: string;
  parentId?: string;
  buttonText?: string;
  buttonVariant?: "default" | "outline" | "ghost";
}

export const CreateArgumentForm = ({ 
  debateId, 
  parentId, 
  buttonText,
  buttonVariant = "default"
}: CreateArgumentFormProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [argumentText, setArgumentText] = useState('');
  const [argumentTyp, setArgumentTyp] = useState<ArgumentTyp>('Pro');
  const { createArgument, creating: isSubmitting } = useCreateArgument(debateId);
  const fieldId = useId();
  const { toast } = useToast();
  const text = useLocalizedText();
  const resolvedButtonText = buttonText ?? text('Add argument', 'Neues Argument hinzufügen');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!argumentText.trim()) {
      toast({
        title: text('Error', 'Fehler'),
        description: text('Please enter argument text.', 'Bitte geben Sie einen Argumenttext ein.'),
        variant: "destructive"
      });
      return;
    }

    const created = await createArgument(argumentText, argumentTyp, parentId);
    if (created) {
      setArgumentText('');
      setArgumentTyp('Pro');
      setIsOpen(false);
      toast({
        title: text('Reply added', 'Antwort hinzugefügt'),
        description: text('Your reply was published.', 'Ihre Antwort wurde veröffentlicht.')
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} className="gap-2">
          <Plus className="h-4 w-4" />
          {resolvedButtonText}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {parentId ? text('Add reply', 'Antwort hinzufügen') : text('Create new argument', 'Neues Argument erstellen')}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-type`}>{text('Argument type', 'Argumenttyp')}</Label>
            <Select value={argumentTyp} onValueChange={(value: ArgumentTyp) => setArgumentTyp(value)}>
              <SelectTrigger id={`${fieldId}-type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="These">{text('Thesis', 'These')}</SelectItem>
                <SelectItem value="Pro">{text('Pro', 'Pro')}</SelectItem>
                <SelectItem value="Contra">{text('Contra', 'Contra')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-text`}>{text('Argument *', 'Argument *')}</Label>
            <Textarea
              id={`${fieldId}-text`}
              maxLength={2000}
              value={argumentText}
              onChange={(e) => setArgumentText(e.target.value)}
              placeholder={text('Enter your argument...', 'Geben Sie Ihr Argument ein...')}
              rows={4}
              required
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isSubmitting}
            >
              {text('Cancel', 'Abbrechen')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? text('Creating...', 'Erstelle...') : text('Add argument', 'Argument hinzufügen')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
