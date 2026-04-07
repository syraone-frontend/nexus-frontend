import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function CompletionScreen({ useCase }) {
  const navigate = useNavigate();

  return (
    <div className="max-w-lg mx-auto py-16 text-center px-4">
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader>
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-400/10 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <CardTitle className="text-xl text-white">Assessment Complete</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-white/50">
            Thank you for completing the assessment. Your responses have been submitted successfully.
          </p>
          {useCase === 'selection' && (
            <p className="text-sm text-white/50">
              The hiring team will review your results and follow up with next steps. You will be notified once your report is ready.
            </p>
          )}
          {useCase === 'development' && (
            <p className="text-sm text-white/50">
              Your personalized development report will be generated shortly. You can view it from your dashboard once it is available.
            </p>
          )}
          {useCase !== 'selection' && useCase !== 'development' && (
            <p className="text-sm text-white/50">
              Your results are being processed. You will be notified when your report is ready.
            </p>
          )}
        </CardContent>
        <CardFooter className="justify-center">
          <Button onClick={() => navigate('/dashboard')} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
            Return to Dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
