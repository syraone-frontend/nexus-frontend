import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function CompletionScreen({ useCase }) {
  const navigate = useNavigate();

  return (
    <div className="max-w-lg mx-auto py-16 text-center">
      <Card>
        <CardHeader>
          <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <CardTitle className="text-xl">Assessment Complete</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Thank you for completing the assessment. Your responses have been submitted successfully.
          </p>
          {useCase === 'selection' && (
            <p className="text-sm text-muted-foreground">
              The hiring team will review your results and follow up with next steps. You will be notified once your report is ready.
            </p>
          )}
          {useCase === 'development' && (
            <p className="text-sm text-muted-foreground">
              Your personalized development report will be generated shortly. You can view it from your dashboard once it is available.
            </p>
          )}
          {useCase !== 'selection' && useCase !== 'development' && (
            <p className="text-sm text-muted-foreground">
              Your results are being processed. You will be notified when your report is ready.
            </p>
          )}
        </CardContent>
        <CardFooter className="justify-center">
          <Button onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
