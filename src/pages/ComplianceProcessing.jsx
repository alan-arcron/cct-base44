import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { FileCheck, Clock, Mail, Upload, XCircle, CheckCircle, Shield } from 'lucide-react';
import CompliancePrepQueue from '@/components/processing/CompliancePrepQueue';
import WaitingClientQueue from '@/components/processing/WaitingClientQueue';
import ExecutionQueues from '@/components/processing/ExecutionQueues';
import CompliancePrepProjectQueue from '@/components/compliance/CompliancePrepProjectQueue';

export default function ComplianceProcessing() {
  const [activeTab, setActiveTab] = useState('compliance_prep');
  const [currentUser, setCurrentUser] = useState(null);
  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  // Projects in compliance prep (assigned to current compliance user)
  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const compliancePrepProjects = allProjects.filter(p =>
    p.workflow_status === 'in_compliance' &&
    (!currentUser || !['compliance', 'processing'].includes(currentUser?.role) || p.assigned_compliance_email === currentUser?.email)
  );

  // Execution-tracked projects (compliance read-only)
  const executionProjects = allProjects.filter(p =>
    ['ready_to_mail', 'submitted_for_recording', 'recording_complete'].includes(p.workflow_status) &&
    p.assigned_compliance_email
  );

  const { data: prepQueue = [] } = useQuery({
    queryKey: ['compliance_prep_queue'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ 
      status: { $in: ['in_compliance_prep', 'revision_requested'] }
    }),
  });

  const { data: waitingClient = [] } = useQuery({
    queryKey: ['waiting_client_queue'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ status: 'waiting_client_approval' }),
  });

  const { data: readyExecution = [] } = useQuery({
    queryKey: ['ready_execution_queue'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ status: 'approved_for_execution' }),
  });

  const { data: inExecution = [] } = useQuery({
    queryKey: ['in_execution_queue'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ 
      status: { $in: ['mailed_to_county', 'submitted_simplifile', 'submitted_efile', 'submitted_for_service'] }
    }),
  });

  const { data: rejected = [] } = useQuery({
    queryKey: ['rejected_queue'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ status: 'rejected' }),
  });

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Compliance Processing</h1>
          <p className="text-xs text-gray-400">Two-phase workflow: Document verification & execution</p>
        </div>
      </div>

      <div className="p-8 max-w-[1600px]">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="compliance_prep" className="gap-2">
              <Shield className="w-4 h-4" />
              Compliance Prep Queue ({compliancePrepProjects.length})
            </TabsTrigger>
            <TabsTrigger value="legacy_prep" className="gap-2">
              <FileCheck className="w-4 h-4" />
              Processing Prep ({prepQueue.length})
            </TabsTrigger>
            <TabsTrigger value="waiting" className="gap-2">
              <Clock className="w-4 h-4" />
              Waiting on Client ({waitingClient.length})
            </TabsTrigger>
            <TabsTrigger value="execution" className="gap-2">
              <CheckCircle className="w-4 h-4" />
              Ready for Execution ({readyExecution.length + executionProjects.length})
            </TabsTrigger>
            <TabsTrigger value="in_progress" className="gap-2">
              <Mail className="w-4 h-4" />
              In Execution ({inExecution.length})
            </TabsTrigger>
            <TabsTrigger value="rejected" className="gap-2">
              <XCircle className="w-4 h-4" />
              Rejected ({rejected.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="compliance_prep">
            <CompliancePrepProjectQueue projects={compliancePrepProjects} />
          </TabsContent>

          <TabsContent value="legacy_prep">
            <CompliancePrepQueue requests={prepQueue} />
          </TabsContent>

          <TabsContent value="waiting">
            <WaitingClientQueue requests={waitingClient} />
          </TabsContent>

          <TabsContent value="execution">
            <ExecutionQueues requests={readyExecution} type="ready" />
          </TabsContent>

          <TabsContent value="in_progress">
            <ExecutionQueues requests={inExecution} type="in_progress" />
          </TabsContent>

          <TabsContent value="rejected">
            <ExecutionQueues requests={rejected} type="rejected" />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}