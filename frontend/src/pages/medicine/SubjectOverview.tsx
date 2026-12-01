import { useParams } from 'react-router-dom';
import BasicInformationCard from '../../components/medicine/BasicInformationCard';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import SubjectContext from '../../components/medicine/SubjectContext';
import VisitScheduleExportButton from '../../components/medicine/VisitScheduleExportButton';

// Chi tiết một người tham gia
const SubjectOverview = () => {
  const { subjectRef = '' } = useParams();

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Người tham gia" />

      <SubjectContext subjectRef={subjectRef}>
        {(subject) => (
          <div className="space-y-6">
            {/* key: đổi người thì tải lại từ đầu */}
            <BasicInformationCard key={subject.subjectRef} subject={subject} />

            <section aria-labelledby="forms-heading" className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 id="forms-heading" className="mb-4 text-lg font-semibold text-slate-900">
                Biểu mẫu
              </h2>
              <VisitScheduleExportButton subjectRef={subject.subjectRef} />
            </section>
          </div>
        )}
      </SubjectContext>
    </MedicineLayout>
  );
};

export default SubjectOverview;
