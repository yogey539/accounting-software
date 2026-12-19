import { Attachment } from 'fyo/core/types';
import { Doc } from 'fyo/model/doc';
import { FormulaMap, HiddenMap } from 'fyo/model/types';

export class PrintSettings extends Doc {
  logo?: Attachment;
  email?: string;
  phone?: string;
  address?: string;
  companyName?: string;
  color?: string;
  font?: string;
  displayLogo?: boolean;
  displayTime?: boolean;
  displayDescription?: boolean;
  displaytermsandconditions?: boolean;
  termsAndConditions?: string;
  posPrintWidth?: number;
  amountInWords?: boolean;
  formulas: FormulaMap = {
    displayLogo: {
      // Picking a logo is enough to have it printed on bills.
      formula: () => !!this.logo || !!this.displayLogo,
      dependsOn: ['logo'],
    },
  };

  override hidden: HiddenMap = {
    termsAndConditions: () => !this.displaytermsandconditions,
  };
}
