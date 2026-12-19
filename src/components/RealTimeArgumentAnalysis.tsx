
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLocalizedText, useTranslation } from '@/utils/i18n';
import { Brain, CheckCircle, XCircle, AlertTriangle, Target, Search, MessageSquare } from 'lucide-react';
import type { ArgumentAnalysis } from '@/types/analysis';
import {
  MIN_ANALYZABLE_LENGTH,
  calculateQualityScore,
  isConcrete,
  isEvidencePresent as isPresent,
  isFallacyFree as isNoFallacy,
  describeAnalysisFailure,
  requestArgumentAnalysis,
  toAnalysisFailure,
  type AnalysisFailure
} from '@/lib/argumentAnalysis';

const AUTO_ANALYZE_DEBOUNCE_MS = 1500;

interface RealTimeArgumentAnalysisProps {
  argumentText: string;
  debateTitle: string;
  debateDescription?: string | null;
  onAnalysisComplete?: (analysis: ArgumentAnalysis, qualityScore: number) => void;
  autoAnalyze?: boolean;
}

export const RealTimeArgumentAnalysis = ({
  argumentText,
  debateTitle,
  debateDescription,
  onAnalysisComplete,
  autoAnalyze = false
}: RealTimeArgumentAnalysisProps) => {
  const [analysis, setAnalysis] = useState<ArgumentAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<AnalysisFailure | null>(null);
  const [qualityScore, setQualityScore] = useState<number>(0);
  const text = useLocalizedText();
  const { language } = useTranslation();

  // Parents usually pass an inline callback. Keeping it in a ref stops a new
  // callback identity from re-arming the auto-analysis timer (which used to
  // call the paid LLM endpoint in an endless loop).
  const onAnalysisCompleteRef = useRef(onAnalysisComplete);
  useEffect(() => {
    onAnalysisCompleteRef.current = onAnalysisComplete;
  }, [onAnalysisComplete]);

  const lastAnalyzedTextRef = useRef<string | null>(null);
  const latestRequestRef = useRef(0);

  const formatStatus = (status: string) => {
    if (isPresent(status)) return text('Present', 'Vorhanden');
    if (status === 'Nicht vorhanden' || status === 'Absent') return text('Absent', 'Nicht vorhanden');
    if (isConcrete(status)) return text('Concrete', 'Konkret');
    if (status === 'Vage' || status === 'Vague') return text('Vague', 'Vage');
    if (isNoFallacy(status)) return text('None', 'Keiner');
    return status;
  };

  const analyzeArgument = useCallback(async () => {
    const trimmed = argumentText.trim();
    if (trimmed.length < MIN_ANALYZABLE_LENGTH || trimmed === lastAnalyzedTextRef.current) return;

    const requestId = ++latestRequestRef.current;
    lastAnalyzedTextRef.current = trimmed;
    setLoading(true);
    setFailure(null);

    try {
      const result = await requestArgumentAnalysis({
        argumentText: trimmed,
        debateTitle,
        debateDescription,
        language
      });
      if (requestId !== latestRequestRef.current) return;

      const score = calculateQualityScore(result);
      setAnalysis(result);
      setQualityScore(score);
      onAnalysisCompleteRef.current?.(result, score);
    } catch (error) {
      if (requestId !== latestRequestRef.current) return;
      // Allow a manual retry of the same text after a failure.
      lastAnalyzedTextRef.current = null;
      setFailure(toAnalysisFailure(error));
      if (import.meta.env.DEV) {
        console.error('Argument analysis failed:', error);
      }
    } finally {
      if (requestId === latestRequestRef.current) {
        setLoading(false);
      }
    }
  }, [argumentText, debateDescription, debateTitle, language]);

  useEffect(() => {
    if (!autoAnalyze || argumentText.trim().length < MIN_ANALYZABLE_LENGTH) return;

    const debounceTimer = setTimeout(() => {
      void analyzeArgument();
    }, AUTO_ANALYZE_DEBOUNCE_MS);

    return () => clearTimeout(debounceTimer);
  }, [analyzeArgument, argumentText, autoAnalyze]);

  const getQualityColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-50 border-green-200';
    if (score >= 60) return 'text-blue-600 bg-blue-50 border-blue-200';
    if (score >= 40) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getQualityMessage = (score: number) => {
    if (score >= 80) return text('Excellent argument quality', 'Ausgezeichnete Argumentqualität');
    if (score >= 60) return text('Solid argument quality', 'Solide Argumentqualität');
    if (score >= 40) return text('Needs improvement', 'Verbesserungsbedarf');
    return text('Argument needs revision', 'Argument benötigt Überarbeitung');
  };

  const getStatusIcon = (status: string, isLogic: boolean = false) => {
    if (isLogic) {
      return isNoFallacy(status) ? <CheckCircle className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-red-600" />;
    }
    return isPresent(status) || isConcrete(status)
      ? <CheckCircle className="h-4 w-4 text-green-600" /> 
      : <XCircle className="h-4 w-4 text-red-600" />;
  };

  if (!analysis && !autoAnalyze) {
    return (
      <Button
        type="button"
        onClick={() => void analyzeArgument()}
        disabled={loading || argumentText.trim().length < MIN_ANALYZABLE_LENGTH}
        variant="outline" 
        size="sm"
        className="gap-2"
      >
        <Brain className="h-4 w-4" />
        {loading ? text('Analyzing...', 'Analysiere...') : text('Check argument quality', 'Argumentqualität prüfen')}
      </Button>
    );
  }

  if (loading) {
    return (
      <Card className="border-blue-200 bg-blue-50/30" role="status">
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-blue-600 animate-pulse" />
            <span className="text-sm text-blue-700">{text('AI is analyzing your argument...', 'KI analysiert Ihr Argument...')}</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) {
    if (!failure) return null;
    return (
      <Card className="border-yellow-200 bg-yellow-50/40" role="alert">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-sm text-yellow-800">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {describeAnalysisFailure(failure, text)}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void analyzeArgument()}>
            {text('Try again', 'Erneut versuchen')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`border-2 ${getQualityColor(qualityScore)}`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            <span className="font-semibold">{text('AI argument analysis', 'KI-Argumentanalyse')}</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={`font-bold ${getQualityColor(qualityScore)}`}>
              {qualityScore}% {text('quality', 'Qualität')}
            </Badge>
            <span className="text-xs font-medium">{getQualityMessage(qualityScore)}</span>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium">{text('Relevance', 'Relevanz')}:</span>
              <Badge variant="outline" className="text-xs">
                {analysis.relevanz.score}/5
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground pl-6">{analysis.relevanz.begruendung}</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-green-600" />
              <span className="text-sm font-medium">{text('Evidence', 'Substantiierung')}:</span>
              {getStatusIcon(analysis.substantiierung.status)}
              <Badge variant="outline" className="text-xs">
                {formatStatus(analysis.substantiierung.status)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground pl-6">{analysis.substantiierung.begruendung}</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-orange-600" />
              <span className="text-sm font-medium">{text('Specificity', 'Spezifitat')}:</span>
              {getStatusIcon(analysis.spezifitaet.status)}
              <Badge variant="outline" className="text-xs">
                {formatStatus(analysis.spezifitaet.status)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground pl-6">{analysis.spezifitaet.begruendung}</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-purple-600" />
              <span className="text-sm font-medium">{text('Logic', 'Logik')}:</span>
              {getStatusIcon(analysis.fehlschluss.status, true)}
              <Badge variant="outline" className="text-xs">
                {formatStatus(analysis.fehlschluss.status)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground pl-6">{analysis.fehlschluss.begruendung}</p>
          </div>
        </div>

        {qualityScore < 60 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              <span className="text-sm font-medium text-yellow-800">{text('Improvement suggestions:', 'Verbesserungsvorschläge:')}</span>
            </div>
            <ul className="text-xs text-yellow-700 space-y-1">
              {analysis.relevanz.score < 3 && <li>{text('• Connect your argument more directly to the debate topic.', '• Stellen Sie eine direktere Verbindung zum Debattenthema her.')}</li>}
              {!isPresent(analysis.substantiierung.status) && <li>{text('• Support your claims with evidence or examples.', '• Unterstützen Sie Ihre Behauptungen mit Beweisen oder Beispielen.')}</li>}
              {!isConcrete(analysis.spezifitaet.status) && <li>{text('• Make your argument more concrete and specific.', '• Formulieren Sie Ihr Argument konkreter und spezifischer.')}</li>}
              {!isNoFallacy(analysis.fehlschluss.status) && <li>{text('• Recheck the logical structure of your argument.', '• Überprüfen Sie die logische Struktur Ihres Arguments.')}</li>}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
