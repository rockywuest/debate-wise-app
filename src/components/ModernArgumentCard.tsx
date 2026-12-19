
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArgumentQualityAnalysis } from './ArgumentQualityAnalysis';
import { CreateArgumentForm } from './CreateArgumentForm';
import { ArgumentRatingButtons } from './ArgumentRatingButtons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatLocalizedDate, useLocalizedText, useTranslation } from '@/utils/i18n';
import { ThumbsUp, ThumbsDown, MessageSquare, MoreHorizontal, Reply, Brain, User, Calendar } from 'lucide-react';

interface ModernArgumentCardProps {
  id: string;
  content: string;
  type: 'pro' | 'contra' | 'neutral';
  author?: string;
  authorUserId: string;
  createdAt: string;
  debateId: string;
}

export const ModernArgumentCard = ({
  id,
  content,
  type,
  author,
  authorUserId,
  createdAt,
  debateId
}: ModernArgumentCardProps) => {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const { language } = useTranslation();
  const text = useLocalizedText();

  const getTypeConfig = () => {
    switch (type) {
      case 'pro':
        return {
          icon: <ThumbsUp className="h-4 w-4" />,
          badge: 'Pro',
          badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
          borderColor: 'border-l-emerald-500',
          iconBg: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900 dark:text-emerald-400'
        };
      case 'contra':
        return {
          icon: <ThumbsDown className="h-4 w-4" />,
          badge: 'Contra',
          badgeColor: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
          borderColor: 'border-l-red-500',
          iconBg: 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400'
        };
      default:
        return {
          icon: <MessageSquare className="h-4 w-4" />,
          badge: 'Neutral',
          badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
          borderColor: 'border-l-blue-500',
          iconBg: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400'
        };
    }
  };

  const typeConfig = getTypeConfig();

  return (
    <div className="space-y-4">
      <Card className={`argument-card border-l-4 ${typeConfig.borderColor}`}>
        <CardContent className="p-6">
          {/* Header */}
          <div className="flex items-center gap-4 mb-4">
            <div className={`p-2 rounded-full ${typeConfig.iconBg} shrink-0`} aria-hidden="true">
              {typeConfig.icon}
            </div>
            
            <div className="flex-1 min-w-0 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <User className="h-3 w-3" aria-hidden="true" />
                  {author}
                </span>
                <time dateTime={createdAt} className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  {formatLocalizedDate(createdAt, language)}
                </time>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge className={typeConfig.badgeColor}>
                  {typeConfig.badge}
                </Badge>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      aria-label={text('More actions', 'Weitere Aktionen')}
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setShowAnalysis(!showAnalysis)}>
                      <Brain className="h-4 w-4 mr-2" aria-hidden="true" />
                      {text('AI analysis', 'KI-Analyse')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowReplyForm(!showReplyForm)}>
                      <Reply className="h-4 w-4 mr-2" aria-hidden="true" />
                      {text('Reply', 'Antworten')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="argument-content mb-6">
            <p className="text-base leading-relaxed whitespace-pre-line">{content}</p>
          </div>

          {/* KI Analysis */}
          {showAnalysis && (
            <div className="mb-6 p-4 bg-muted/50 rounded-lg border">
              <ArgumentQualityAnalysis argumentId={id} argumentText={content} />
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex items-center justify-between pt-4 border-t">
            <ArgumentRatingButtons argumentId={id} authorUserId={authorUserId} />
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowReplyForm(!showReplyForm)}
              className="modern-button modern-button-ghost"
            >
              <Reply className="h-4 w-4" />
              {text('Reply', 'Antworten')}
            </Button>
          </div>

          {/* Reply Form */}
          {showReplyForm && (
            <div className="mt-6 pt-6 border-t bg-muted/30 -mx-6 px-6 pb-6 rounded-b-lg">
              <CreateArgumentForm 
                debateId={debateId}
                parentId={id}
                buttonText={text('Send reply', 'Antwort senden')}
                buttonVariant="default"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
