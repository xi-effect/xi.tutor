import { useTranslation } from 'react-i18next';
import { IconOptionPicker } from '../../shared/IconOptionPicker';
import {
  DashedLineIcon,
  DashDotLineIcon,
  DottedLineIcon,
  DoubleLineIcon,
  SolidLineIcon,
  SparseLineIcon,
  WavyLineIcon,
} from './lineStyleIcons';
import { availableLineStyles, isLineStyleId, type LineStyleId } from './lineStyle';

const ICONS: Record<LineStyleId, () => React.ReactNode> = {
  solid: SolidLineIcon,
  dashed: DashedLineIcon,
  dotted: DottedLineIcon,
  sparse: SparseLineIcon,
  'dash-dot': DashDotLineIcon,
  wavy: WavyLineIcon,
  double: DoubleLineIcon,
};

export const LineStylePicker = ({
  value,
  allowDouble,
  allowWavy,
  onChange,
  className,
}: {
  value: string | null;
  allowDouble: boolean;
  allowWavy: boolean;
  onChange: (style: LineStyleId) => void;
  className?: string;
}) => {
  const { t } = useTranslation('board');
  const options = availableLineStyles
    .filter((style) => {
      if (style === 'double' && !allowDouble) return false;
      if (style === 'wavy' && !allowWavy) return false;
      return true;
    })
    .map((style) => ({ id: style, label: t(`lineStyle.${style}`), Icon: ICONS[style] }));

  return (
    <IconOptionPicker
      label={t('lineStyle.label')}
      options={options}
      value={value && isLineStyleId(value) ? value : null}
      onChange={onChange}
      className={className}
    />
  );
};
