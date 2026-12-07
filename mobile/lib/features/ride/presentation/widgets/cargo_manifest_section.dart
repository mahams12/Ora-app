/// Ora Move — cargo manifest editor shared by the original booking composer
/// and the dedicated logistics request form. Purely presentational: drives a
/// [CargoDraft] copyWith pipeline; validity is enforced at submit time.
library;

import 'package:flutter/material.dart';

import '../../../../app/theme/ora_colors.dart';
import '../../../../app/theme/ora_radius.dart';
import '../../../../app/theme/ora_spacing.dart';
import '../../../../app/theme/ora_typography.dart';
import '../../../../app/theme/widgets/widgets.dart';
import '../../domain/models/cargo_draft.dart';

/// Ora Move — cargo manifest form shown in the compose pane when
/// serviceType == 'move'. Server re-validates every field on create.
class CargoManifestSection extends StatelessWidget {
  const CargoManifestSection({super.key, required this.cargo, required this.onChanged});

  final CargoDraft cargo;
  final ValueChanged<CargoDraft> onChanged;

  @override
  Widget build(BuildContext context) {
    return OraCard(
      padding: const EdgeInsets.all(OraSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Cargo details',
            style: OraTypography.title(OraColors.textPrimary),
          ),
          const SizedBox(height: OraSpacing.xxs),
          Text(
            'Tell the logistics partner exactly what is being moved so the '
            'right vehicle and crew can be assigned.',
            style: OraTypography.caption(OraColors.textMuted),
          ),
          const SizedBox(height: OraSpacing.md),
          Text(
            'Cargo type',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Wrap(
            spacing: OraSpacing.xs,
            runSpacing: OraSpacing.xs,
            children: [
              for (final t in kCargoTypes)
                OraChip(
                  label: cargoTypeLabel(t),
                  selected: cargo.cargoType == t,
                  onTap: () => onChanged(cargo.copyWith(cargoType: t)),
                ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          Row(
            children: [
              Expanded(
                child: OraTextField(
                  label: 'Total weight (kg)',
                  hint: 'e.g. 120',
                  initialValue: cargo.weightText,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  textInputAction: TextInputAction.next,
                  onChanged: (v) => onChanged(cargo.copyWith(weightText: v)),
                ),
              ),
              const SizedBox(width: OraSpacing.sm),
              Expanded(
                child: OraTextField(
                  label: 'Packages',
                  hint: '1',
                  initialValue: cargo.packageCountText,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  onChanged: (v) =>
                      onChanged(cargo.copyWith(packageCountText: v)),
                ),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          Text(
            'Package dimensions (cm)',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.xs),
          Row(
            children: [
              Expanded(
                child: OraTextField(
                  label: 'Length',
                  hint: 'cm',
                  initialValue: cargo.lengthText,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  textInputAction: TextInputAction.next,
                  onChanged: (v) => onChanged(cargo.copyWith(lengthText: v)),
                ),
              ),
              const SizedBox(width: OraSpacing.xs),
              Expanded(
                child: OraTextField(
                  label: 'Width',
                  hint: 'cm',
                  initialValue: cargo.widthText,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  textInputAction: TextInputAction.next,
                  onChanged: (v) => onChanged(cargo.copyWith(widthText: v)),
                ),
              ),
              const SizedBox(width: OraSpacing.xs),
              Expanded(
                child: OraTextField(
                  label: 'Height',
                  hint: 'cm',
                  initialValue: cargo.heightText,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  textInputAction: TextInputAction.next,
                  onChanged: (v) => onChanged(cargo.copyWith(heightText: v)),
                ),
              ),
            ],
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Cargo description',
            hint: 'What is being moved?',
            initialValue: cargo.description,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (v) => onChanged(cargo.copyWith(description: v)),
          ),
          const SizedBox(height: OraSpacing.md),
          CargoFlagRow(
            label: 'Fragile cargo',
            subtitle: 'Needs careful handling and secure packaging',
            checked: cargo.fragile,
            onTap: () => onChanged(cargo.copyWith(fragile: !cargo.fragile)),
          ),
          const SizedBox(height: OraSpacing.xs),
          CargoFlagRow(
            label: 'Heavy cargo',
            subtitle: 'Needs extra loaders or lifting equipment',
            checked: cargo.heavyCargo,
            onTap: () =>
                onChanged(cargo.copyWith(heavyCargo: !cargo.heavyCargo)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Special handling (optional)',
            hint: 'e.g. keep upright, temperature sensitive',
            initialValue: cargo.handlingInstructions,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (v) =>
                onChanged(cargo.copyWith(handlingInstructions: v)),
          ),
          const SizedBox(height: OraSpacing.md),
          Text(
            'Pickup & delivery contacts',
            style: OraTypography.label(OraColors.textSecondary),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Sender name',
            hint: 'Who hands over the cargo',
            initialValue: cargo.senderName,
            textInputAction: TextInputAction.next,
            textCapitalization: TextCapitalization.words,
            onChanged: (v) => onChanged(cargo.copyWith(senderName: v)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Sender phone',
            hint: '+92 3XX XXXXXXX',
            initialValue: cargo.senderPhone,
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.next,
            onChanged: (v) => onChanged(cargo.copyWith(senderPhone: v)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Receiver name',
            hint: 'Who receives the cargo',
            initialValue: cargo.receiverName,
            textInputAction: TextInputAction.next,
            textCapitalization: TextCapitalization.words,
            onChanged: (v) => onChanged(cargo.copyWith(receiverName: v)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Receiver phone',
            hint: '+92 3XX XXXXXXX',
            initialValue: cargo.receiverPhone,
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.next,
            onChanged: (v) => onChanged(cargo.copyWith(receiverPhone: v)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Pickup instructions (optional)',
            hint: 'e.g. 3rd floor, no lift, call on arrival',
            initialValue: cargo.pickupInstructions,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (v) =>
                onChanged(cargo.copyWith(pickupInstructions: v)),
          ),
          const SizedBox(height: OraSpacing.sm),
          OraTextField(
            label: 'Delivery instructions (optional)',
            hint: 'e.g. deliver to warehouse gate 2',
            initialValue: cargo.deliveryInstructions,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (v) =>
                onChanged(cargo.copyWith(deliveryInstructions: v)),
          ),
        ],
      ),
    );
  }
}

/// Ora Move — checkbox-style flag row (fragile / heavy cargo), same toggle
/// pattern as the buy_deliver attestation.
class CargoFlagRow extends StatelessWidget {
  const CargoFlagRow({
    super.key,
    required this.label,
    required this.subtitle,
    required this.checked,
    required this.onTap,
  });

  final String label;
  final String subtitle;
  final bool checked;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(OraRadius.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            checked ? Icons.check_box : Icons.check_box_outline_blank,
            size: 20,
            color: checked ? OraColors.tealBright : OraColors.textMuted,
          ),
          const SizedBox(width: OraSpacing.xs),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: OraTypography.bodyEmphasis(OraColors.textPrimary),
                ),
                Text(
                  subtitle,
                  style: OraTypography.caption(OraColors.textMuted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

