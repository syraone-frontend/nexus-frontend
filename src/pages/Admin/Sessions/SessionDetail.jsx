import { useParams } from 'react-router-dom';

export default function SessionDetail() {
  const { sessionId } = useParams();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold mb-4">Session {sessionId}</h1>
      <p className="text-gray-600">Loading assessment bundle...</p>
    </div>
  );
}
