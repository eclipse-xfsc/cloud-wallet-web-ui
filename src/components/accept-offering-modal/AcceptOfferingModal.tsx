import type { FormEvent } from 'react';
import { Button, Form, Modal, ModalBody, ModalHeader, ModalTitle } from 'react-bootstrap';
import { useTranslations } from 'next-intl';

interface OfferingModalProps {
  show: boolean;
  handleClose: () => void;
  onSubmit: () => void;
}

const AcceptDenyOfferingModal = ({ show, handleClose, onSubmit }: OfferingModalProps): JSX.Element => {
  const t = useTranslations('Offering');

  const handleAcceptOffering = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    onSubmit();
    handleClose();
  };

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
    >
      <ModalHeader closeButton>
        <ModalTitle>{t('title')}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <Form onSubmit={handleAcceptOffering}>
          <Button
            variant="primary"
            type="submit"
          >
            {t('accept')}
          </Button>
        </Form>
      </ModalBody>
    </Modal>
  );
};

export default AcceptDenyOfferingModal;
