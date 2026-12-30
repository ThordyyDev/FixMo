import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import { Button, LoadingIndicator, StatusBadge, TextInput } from '@/components';
import { WORKER_DOCUMENT_DEFINITIONS } from '@/services/workerDocuments';
import {
  AdminWorkerItem,
  WorkerDocumentKey,
  WorkerVerificationStatus,
} from '@/types';
import {
  getWorkerDisplayName,
  PendingDecision,
  ZoomedDocState,
} from './adminTypes';

// ==================== DOCUMENT INSPECTOR MODAL ====================

export interface DocumentInspectorModalProps {
  worker: AdminWorkerItem | null;
  docUrls: Partial<Record<WorkerDocumentKey, string>>;
  loadingDocs: boolean;
  onClose: () => void;
  onZoomDocument: (doc: ZoomedDocState) => void;
  onOpenDecisionModal: (
    worker: AdminWorkerItem,
    decision: WorkerVerificationStatus
  ) => void;
}

export const DocumentInspectorModal: React.FC<DocumentInspectorModalProps> = ({
  worker,
  docUrls,
  loadingDocs,
  onClose,
  onZoomDocument,
  onOpenDecisionModal,
}) => {
  return (
    <Modal
      visible={worker !== null}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.inspectorCard}>
          <View style={styles.inspectorHeader}>
            <View style={styles.inspectorHeaderText}>
              <Text style={styles.modalTitle}>
                Verification Documents —{' '}
                {worker ? getWorkerDisplayName(worker) : 'Worker'}
              </Text>
              <Text style={styles.inspectorSubtitle}>
                Barangay Tinago required clearances (Police, NBI, Residency, Valid ID)
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close document inspector"
              onPress={onClose}
              hitSlop={8}
            >
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {loadingDocs ? (
            <View style={styles.inspectorLoading}>
              <LoadingIndicator
                size="large"
                message="Loading private signed document URLs..."
              />
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.inspectorGrid}
            >
              {WORKER_DOCUMENT_DEFINITIONS.map((def) => {
                const hasPath = Boolean(worker?.[def.key]);
                const url = docUrls[def.key];

                return (
                  <View key={def.key} style={styles.inspectorDocTile}>
                    <View style={styles.inspectorDocHeader}>
                      <Text style={styles.inspectorDocTitle}>{def.title}</Text>
                      <StatusBadge
                        label={hasPath ? 'Uploaded' : 'Missing'}
                        status={hasPath ? 'success' : 'error'}
                        size="sm"
                      />
                    </View>

                    {url ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Zoom ${def.title}`}
                        onPress={() => onZoomDocument({ title: def.title, url })}
                        style={styles.inspectorImageBox}
                      >
                        <Image
                          source={{ uri: url }}
                          style={styles.inspectorImage}
                          resizeMode="cover"
                        />
                        <View style={styles.zoomHintPill}>
                          <Ionicons
                            name="expand-outline"
                            size={12}
                            color={Colors.textInverse}
                          />
                          <Text style={styles.zoomHintText}>Zoom</Text>
                        </View>
                      </Pressable>
                    ) : (
                      <View style={styles.missingDocBox}>
                        <Ionicons
                          name="document-outline"
                          size={28}
                          color={Colors.textTertiary}
                        />
                        <Text style={styles.missingDocText}>
                          {hasPath
                            ? 'Unable to load preview'
                            : 'Not uploaded yet'}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}

          {worker ? (
            <View style={styles.inspectorFooter}>
              <Button
                title="Close"
                variant="outline"
                size="sm"
                onPress={onClose}
              />
              <View style={styles.inspectorFooterRight}>
                {worker.verification_status !== 'rejected' ? (
                  <Button
                    title="Reject with Reason"
                    variant="outline"
                    size="sm"
                    onPress={() => onOpenDecisionModal(worker, 'rejected')}
                    style={styles.rejectBtn}
                  />
                ) : null}
                {worker.verification_status !== 'verified' ? (
                  <Button
                    title="Approve Worker"
                    variant="primary"
                    size="sm"
                    onPress={() => onOpenDecisionModal(worker, 'verified')}
                  />
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};

// ==================== FULL-SIZE DOCUMENT ZOOM LIGHTBOX ====================

export interface DocumentZoomModalProps {
  zoomedDoc: ZoomedDocState | null;
  onClose: () => void;
}

export const DocumentZoomModal: React.FC<DocumentZoomModalProps> = ({
  zoomedDoc,
  onClose,
}) => {
  return (
    <Modal
      visible={zoomedDoc !== null}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.zoomBackdrop}>
        <View style={styles.zoomHeader}>
          <Text style={styles.zoomTitle}>{zoomedDoc?.title}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close full-size preview"
            onPress={onClose}
            style={styles.zoomCloseBtn}
          >
            <Ionicons name="close" size={24} color={Colors.textInverse} />
          </Pressable>
        </View>
        {zoomedDoc?.url ? (
          <Image
            source={{ uri: zoomedDoc.url }}
            style={styles.zoomImage}
            resizeMode="contain"
          />
        ) : null}
      </View>
    </Modal>
  );
};

// ==================== VERIFICATION DECISION CONFIRMATION MODAL ====================

export interface VerificationDecisionModalProps {
  pendingDecision: PendingDecision | null;
  reasonInput: string;
  reasonError: string | null;
  onChangeReason: (text: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const VerificationDecisionModal: React.FC<
  VerificationDecisionModalProps
> = ({
  pendingDecision,
  reasonInput,
  reasonError,
  onChangeReason,
  onClose,
  onConfirm,
}) => {
  const decision = pendingDecision?.decision;
  const workerName = pendingDecision
    ? getWorkerDisplayName(pendingDecision.worker)
    : 'this worker';

  const requiresReason = decision === 'rejected' || decision === 'suspended';

  return (
    <Modal
      visible={pendingDecision !== null}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            {decision === 'verified'
              ? 'Approve Worker Verification'
              : decision === 'suspended'
              ? 'Suspend Skilled Worker'
              : 'Reject Worker Verification'}
          </Text>
          <Text style={styles.modalMessage}>
            {decision === 'verified'
              ? `Approve ${workerName} so Barangay Tinago residents can discover and book them?`
              : `Enter a clear reason for ${
                  decision === 'suspended' ? 'suspending' : 'rejecting'
                } ${workerName}. This message will be shown to the worker.`}
          </Text>

          {requiresReason ? (
            <TextInput
              label="Reason (Required)"
              required
              multiline
              numberOfLines={3}
              placeholder="e.g. NBI Clearance photo is blurry — please upload a clearer copy."
              value={reasonInput}
              onChangeText={onChangeReason}
              errorText={reasonError || undefined}
              containerStyle={styles.reasonInputContainer}
            />
          ) : null}

          <View style={styles.modalActions}>
            <Button
              title="Cancel"
              variant="outline"
              size="sm"
              onPress={onClose}
              style={styles.modalActionBtn}
            />
            <Button
              title={
                decision === 'verified'
                  ? 'Approve'
                  : decision === 'suspended'
                  ? 'Suspend'
                  : 'Reject'
              }
              variant={decision === 'verified' ? 'primary' : 'danger'}
              size="sm"
              onPress={onConfirm}
              style={styles.modalActionBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  modalMessage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  reasonInputContainer: {
    marginBottom: Spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalActionBtn: {
    flex: 1,
  },
  inspectorCard: {
    width: '100%',
    maxWidth: 820,
    maxHeight: '90%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  inspectorHeaderText: {
    flex: 1,
  },
  inspectorSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  inspectorLoading: {
    paddingVertical: Spacing.huge,
  },
  inspectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  inspectorDocTile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 240,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  inspectorDocHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  inspectorDocTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  inspectorImageBox: {
    position: 'relative',
    height: 170,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSecondary,
  },
  inspectorImage: {
    width: '100%',
    height: '100%',
  },
  zoomHintPill: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.scrim,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  zoomHintText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  missingDocBox: {
    height: 170,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  missingDocText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  inspectorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: Spacing.sm,
  },
  inspectorFooterRight: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  rejectBtn: {
    borderColor: Colors.errorBorder,
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: Colors.scrimHeavy,
    padding: Spacing.xl,
  },
  zoomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  zoomTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  zoomCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.heroSurfaceHover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImage: {
    flex: 1,
    width: '100%',
  },
});
